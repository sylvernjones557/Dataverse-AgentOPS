import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
} from 'firebase/auth';
import {
  Timestamp,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_EVENT_STATE,
  DEFAULT_JUDGES,
  DEFAULT_PUBLIC_CONFIG,
  EMPTY_R1_SCORES,
  EMPTY_R2_SCORES,
  SAMPLE_PROBLEMS,
  SAMPLE_TEAMS,
} from '../data/defaults';
import {
  OperationType,
  auth,
  db,
  getSecondaryAuth,
  googleProvider,
  handleFirestoreError,
} from '../firebase';
import {
  AdminUser,
  AllocationHistoryEntry,
  ApplicationType,
  AuditActionType,
  AuditLogEntry,
  AuthRole,
  EvaluationRecord,
  EventPublicConfig,
  EventState,
  Judge,
  JudgeId,
  JudgePresence,
  ProblemStatement,
  PublicTeamCard,
  QrRegistrationSession,
  RecommendationOption,
  RegistrationStatus,
  Round1Scores,
  Round2Scores,
  Round2ScoringMode,
  RoundPhase,
  Team,
  TeamMemberContact,
  TeamReviewStatus,
  ViewId,
} from '../types/evaluation';
import { collegeDepartmentKey, isTeamEligible } from '../utils/teamEligibility';
import {
  isValidStudentEmail,
  isValidStudentMobile,
  sanitizeMemberContacts,
} from '../utils/teamContacts';
import {
  compareTeamIds,
  formatTeamId,
  getLowestAvailableTeamNumber,
  getMissingTeamIds,
  getTeamInitials,
  getUsedTeamNumbers,
  isAdminCurrentlyOnline,
  sortFinalistsWithManualOrder,
  sumRound1,
  sumRound2,
  validateRound1Completion,
  validateRound2Completion,
} from '../utils/scoring';

const PRIMARY_ADMIN_EMAIL = 'sylvesterjones557@gmail.com';
const JUDGE_EMAIL_DOMAIN = 'judge.agentops.local';

export function judgeUsernameToEmail(usernameOrEmail: string): string {
  const raw = usernameOrEmail.trim().toLowerCase();
  if (!raw) return '';
  if (raw.includes('@')) return raw;
  const clean = raw.replace(/[^a-z0-9._-]/g, '');
  return clean ? `${clean}@${JUDGE_EMAIL_DOMAIN}` : '';
}

interface ToastState {
  message: string;
  tone: 'success' | 'info' | 'warning';
}

interface EvaluationContextValue {
  // Auth & workspace mode
  firebaseUser: User | null;
  authLoading: boolean;
  authRole: AuthRole;
  isAdminAccount: boolean;
  matchedJudge: Judge | null;
  adminOnline: boolean;
  activeWorkspaceRole: 'admin' | 'judge' | null;
  setWorkspaceRoleOverride: (role: 'admin' | 'judge') => void;
  loginError: string | null;
  clearLoginError: () => void;
  signInWithGoogle: (intendedRole: 'admin' | 'judge') => Promise<void>;
  signInJudgeWithCredentials: (username: string, password: string) => Promise<void>;
  signOutAccount: () => Promise<void>;

  // Navigation
  activeView: ViewId;
  activeRound: RoundPhase;
  setActiveRound: (round: RoundPhase) => void;
  selectedTeamId: string;
  selectedAgentXecTeamId: string;
  setSelectedAgentXecTeamId: (teamId: string) => void;
  navigate: (view: ViewId, teamId?: string) => void;

  // Live Firestore data
  publicConfig: EventPublicConfig;
  publicTeams: PublicTeamCard[];
  publicTeamsLoading: boolean;
  publicTeamsError: string | null;
  eventState: EventState;
  teams: Team[];
  problemStatements: ProblemStatement[];
  allocationHistory: AllocationHistoryEntry[];
  judges: Judge[];
  activeJudges: Judge[];
  judgePresence: JudgePresence[];
  evaluations: EvaluationRecord[];
  auditLogs: AuditLogEntry[];
  admins: AdminUser[];
  qrRegistrations: QrRegistrationSession[];
  dataReady: boolean;

  // Presence
  setActiveEvaluationPresence: (
    teamId: string | null,
    round: RoundPhase | ''
  ) => Promise<void>;

  // Admin actions
  updatePublicEventConfig: (updates: Partial<EventPublicConfig>) => Promise<void>;
  setRoundDuration: (round: 'round1' | 'round2', minutes: number) => Promise<void>;
  registerTeam: (input: {
    name: string;
    collegeName: string;
    departmentName: string;
    applicationType: ApplicationType;
    members: string[];
    memberContacts: TeamMemberContact[];
    registrationStatus: RegistrationStatus;
    problemCode?: string;
  }, options?: {
    silent?: boolean;
    reservedNumbers?: Set<number>;
    existingKeys?: Set<string>;
  }) => Promise<string>;
  updateTeamDetails: (
    teamId: string,
    updates: {
      name: string;
      collegeName: string;
      departmentName: string;
      applicationType: ApplicationType;
      members: string[];
      memberContacts: TeamMemberContact[];
      registrationStatus: RegistrationStatus;
      problemCode?: string;
    }
  ) => Promise<void>;
  deleteTeam: (teamId: string) => Promise<void>;
  nextTeamId: string;
  teamIdGaps: string[];
  canCompactTeamIds: boolean;
  resequenceTeamIds: () => Promise<void>;
  reviewTeamRegistration: (teamId: string, decision: 'approved' | 'rejected') => Promise<void>;
  createQrRegistrationSession: () => Promise<{ token: string; expiresAtIso: string }>;
  cancelQrRegistrationSession: (token: string) => Promise<void>;
  importQrRegistrationSession: (token: string) => Promise<string>;
  discardQrRegistrationSession: (token: string) => Promise<void>;
  createProblemStatement: (input: {
    title: string;
    domain: string;
    description: string;
  }) => Promise<string>;
  updateProblemStatement: (
    code: string,
    updates: { title: string; domain: string; description: string }
  ) => Promise<void>;
  deleteProblemStatement: (code: string) => Promise<void>;
  assignProblemToTeam: (input: {
    teamId: string;
    problemCode: string;
    reason: string;
    confirmReassign?: boolean;
  }) => Promise<void>;
  updateJudgeAccount: (
    judgeId: JudgeId,
    updates: {
      name: string;
      shortName: string;
      role: string;
      username: string;
      active: boolean;
      newPassword?: string;
      previousPassword?: string;
    }
  ) => Promise<void>;
  addAdminUser: (input: {
    uid: string;
    email: string;
    displayName: string;
  }) => Promise<void>;
  toggleShortlist: (teamId: string) => Promise<void>;
  confirmShortlist: () => Promise<void>;

  // Round lifecycle & exception controls
  startRound1: (durationMinutes?: number) => Promise<void>;
  stopAndResetRound1: (reason?: string) => Promise<void>;
  completeRound1: (overrideReason?: string) => Promise<void>;
  reopenRound1: (reason: string) => Promise<void>;
  setRound2ScoringMode: (
    mode: Round2ScoringMode,
    exceptionJudgeId: string,
    reason: string
  ) => Promise<void>;
  startRound2: (durationMinutes?: number) => Promise<void>;
  stopAndResetRound2: (reason?: string) => Promise<void>;
  completeRound2: (overrideOrderIds?: string[]) => Promise<void>;
  reopenRound2: (reason: string) => Promise<void>;
  saveManualFinalOrder: (orderedTeamIds: string[]) => Promise<void>;
  publishFinalResults: (overrideOrderIds?: string[]) => Promise<void>;
  seedSampleEventData: () => Promise<void>;
  importCsvEventTeams: (options?: { replacePlaceholderSamples?: boolean }) => Promise<number>;

  // Judge evaluation actions
  saveRound1Draft: (
    teamId: string,
    judgeId: JudgeId,
    scores: Round1Scores,
    recommendation: RecommendationOption,
    remarks: string
  ) => Promise<void>;
  submitRound1Evaluation: (
    teamId: string,
    judgeId: JudgeId,
    scores: Round1Scores,
    recommendation: RecommendationOption,
    remarks: string
  ) => Promise<void>;
  reopenOwnRound1Evaluation: (teamId: string, judgeId: JudgeId) => Promise<void>;
  saveRound2Draft: (
    teamId: string,
    judgeId: JudgeId,
    scores: Round2Scores,
    remarks: string
  ) => Promise<void>;
  submitRound2Evaluation: (
    teamId: string,
    judgeId: JudgeId,
    scores: Round2Scores,
    remarks: string
  ) => Promise<void>;
  reopenOwnRound2Evaluation: (teamId: string, judgeId: JudgeId) => Promise<void>;

  // UI toast
  toast: ToastState | null;
  dismissToast: () => void;
  showToast: (message: string, tone?: ToastState['tone']) => void;
}

const EvaluationContext = createContext<EvaluationContextValue | null>(null);

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

function generateQrToken(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function computeTeamAllowedJudgeEmails(
  team: Pick<Team, 'registrationStatus' | 'reviewStatus'>,
  judges: Judge[]
): string[] {
  if (!isTeamEligible(team)) return [];
  return judges
    .filter((j) => j.active && j.email.trim().length > 0)
    .map((j) => j.email.trim().toLowerCase())
    .slice(0, 3);
}

export function EvaluationProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isAdminAccount, setIsAdminAccount] = useState(false);
  const [matchedJudge, setMatchedJudge] = useState<Judge | null>(null);
  const [workspaceRoleOverride, setWorkspaceRoleOverride] = useState<
    'admin' | 'judge' | null
  >(null);
  const [intendedLoginRole, setIntendedLoginRole] = useState<
    'admin' | 'judge' | null
  >(null);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<ViewId>('overview');
  const [activeRound, setActiveRoundState] = useState<RoundPhase>('round1');
  const [selectedTeamId, setSelectedTeamId] = useState<string>('');
  const [selectedAgentXecTeamId, setSelectedAgentXecTeamId] = useState<string>('');
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Firestore synced states
  const [publicConfig, setPublicConfig] = useState<EventPublicConfig>(
    DEFAULT_PUBLIC_CONFIG
  );
  const [publicTeams, setPublicTeams] = useState<PublicTeamCard[]>([]);
  const [publicTeamsLoading, setPublicTeamsLoading] = useState(true);
  const [publicTeamsError, setPublicTeamsError] = useState<string | null>(null);
  const [eventState, setEventState] = useState<EventState>(DEFAULT_EVENT_STATE);
  const [teams, setTeams] = useState<Team[]>([]);
  const [problemStatements, setProblemStatements] = useState<ProblemStatement[]>(
    []
  );
  const [allocationHistory, setAllocationHistory] = useState<
    AllocationHistoryEntry[]
  >([]);
  const [judges, setJudges] = useState<Judge[]>(DEFAULT_JUDGES);
  const [judgePresence, setJudgePresence] = useState<JudgePresence[]>([]);
  const [evaluations, setEvaluations] = useState<EvaluationRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [qrRegistrations, setQrRegistrations] = useState<QrRegistrationSession[]>([]);
  const [dataReady, setDataReady] = useState(false);
  const [publicConfigLoaded, setPublicConfigLoaded] = useState(false);
  const [presenceNowMs, setPresenceNowMs] = useState(() => Date.now());
  const adminSessionIdRef = useRef<string>(makeId('adm'));
  const adminKickInFlightRef = useRef(false);
  const importingQrTokensRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const id = window.setInterval(() => setPresenceNowMs(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const showToast = useCallback(
    (message: string, tone: ToastState['tone'] = 'info') => {
      setToast({ message, tone });
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3200);
    },
    []
  );

  const dismissToast = useCallback(() => setToast(null), []);
  const clearLoginError = useCallback(() => setLoginError(null), []);

  // Derived active role
  const authRole: AuthRole = useMemo(() => {
    if (!firebaseUser) return 'public';
    if (isAdminAccount) return 'admin';
    if (matchedJudge && matchedJudge.active) return 'judge';
    return 'unauthorized';
  }, [firebaseUser, isAdminAccount, matchedJudge]);

  const activeWorkspaceRole: 'admin' | 'judge' | null = useMemo(() => {
    if (authRole === 'public' || authRole === 'unauthorized') return null;
    if (isAdminAccount && matchedJudge && matchedJudge.active) {
      return workspaceRoleOverride ?? 'admin';
    }
    return isAdminAccount ? 'admin' : 'judge';
  }, [authRole, isAdminAccount, matchedJudge, workspaceRoleOverride]);

  const activeJudges = useMemo(
    () => judges.filter((j) => j.active),
    [judges]
  );

  const adminOnline = useMemo(
    () => isAdminAccount || isAdminCurrentlyOnline(publicConfig, presenceNowMs),
    [isAdminAccount, publicConfig, presenceNowMs]
  );

  const nextTeamId = useMemo(
    () => formatTeamId(getLowestAvailableTeamNumber(teams)),
    [teams]
  );

  const teamIdGaps = useMemo(() => getMissingTeamIds(teams), [teams]);

  const canCompactTeamIds = useMemo(() => {
    if (!isAdminAccount || teamIdGaps.length === 0) return false;
    const sorted = [...teams].sort((a, b) => compareTeamIds(a.id, b.id));
    const shifted = sorted.filter((t, idx) => t.id !== formatTeamId(idx + 1));
    if (shifted.length === 0) return false;
    const shiftedIds = new Set(shifted.map((t) => t.id));
    if (evaluations.some((ev) => shiftedIds.has(ev.teamId))) {
      return false;
    }
    return shifted.every((t) => {
      const hasCollege = Boolean((t.collegeName ?? '').trim());
      const primary = t.memberContacts?.[0];
      if (!hasCollege || !primary) return false;
      return (
        isValidStudentEmail(primary.email) &&
        isValidStudentMobile(primary.mobile)
      );
    });
  }, [isAdminAccount, teamIdGaps, teams, evaluations]);

  const verifyAdminOnlineFromServer = useCallback(async (): Promise<boolean> => {
    const pubRef = doc(db, 'eventConfig', 'public');
    try {
      const snap = await getDocFromServer(pubRef);
      if (!snap.exists()) return false;
      return isAdminCurrentlyOnline(snap.data() as EventPublicConfig, Date.now());
    } catch {
      try {
        const snap = await getDoc(pubRef);
        if (!snap.exists()) return false;
        return isAdminCurrentlyOnline(snap.data() as EventPublicConfig, Date.now());
      } catch {
        return false;
      }
    }
  }, []);

  // Bootstrap defaults when Admin signs in for the first time
  const bootstrapAdminDatabase = useCallback(async (user: User) => {
    const email = (user.email ?? '').toLowerCase();
    const batch = writeBatch(db);
    let hasWrites = false;

    const adminRef = doc(db, 'admins', user.uid);
    const adminSnap = await getDoc(adminRef);
    if (!adminSnap.exists()) {
      batch.set(adminRef, {
        uid: user.uid,
        email,
        displayName: user.displayName || 'Event Administrator',
        createdAt: serverTimestamp(),
      });
      hasWrites = true;
    }

    const pubRef = doc(db, 'eventConfig', 'public');
    const pubSnap = await getDoc(pubRef);
    const heartbeatNowIso = new Date().toISOString();
    if (!pubSnap.exists()) {
      batch.set(pubRef, {
        ...DEFAULT_PUBLIC_CONFIG,
        adminSessionActive: true,
        adminLastHeartbeatAtIso: heartbeatNowIso,
        adminSessionId: adminSessionIdRef.current,
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;
    } else {
      batch.update(pubRef, {
        adminSessionActive: true,
        adminLastHeartbeatAtIso: heartbeatNowIso,
        adminSessionId: adminSessionIdRef.current,
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;
    }

    const stateRef = doc(db, 'eventState', 'current');
    const stateSnap = await getDoc(stateRef);

    const resolvedJudges: Judge[] = [];
    let judge3NewlyBootstrapped = false;

    for (const j of DEFAULT_JUDGES) {
      const jRef = doc(db, 'judges', j.id);
      const jSnap = await getDoc(jRef);
      if (!jSnap.exists()) {
        batch.set(jRef, { ...j, updatedAt: serverTimestamp() });
        hasWrites = true;
        resolvedJudges.push(j);
        if (j.id === 'j3') {
          judge3NewlyBootstrapped = true;
        }
      } else {
        const existing = jSnap.data() as Partial<Judge>;
        const normalized: Judge = {
          id: j.id,
          name: existing.name || j.name,
          shortName: existing.shortName || j.shortName,
          role: existing.role || j.role,
          username: existing.username ?? j.username,
          email: existing.email || j.email,
          uid: existing.uid ?? '',
          active: existing.active ?? true,
        };
        resolvedJudges.push(normalized);
        if (existing.username === undefined || existing.uid === undefined) {
          batch.set(jRef, {
            ...normalized,
            updatedAt: serverTimestamp(),
          });
          hasWrites = true;
        }
      }
    }

    const activeJudgeEmails = resolvedJudges
      .filter((j) => j.active && j.email.trim().length > 0)
      .map((j) => j.email.trim().toLowerCase())
      .slice(0, 3);

    const stateData = stateSnap.exists() ? (stateSnap.data() as Partial<EventState>) : null;
    const currentEmails = Array.isArray(stateData?.activeJudgeEmails)
      ? stateData.activeJudgeEmails.map((e) => String(e).toLowerCase())
      : [];
    const activeEmailsChanged =
      currentEmails.length !== activeJudgeEmails.length ||
      activeJudgeEmails.some((e) => !currentEmails.includes(e));

    if (!stateSnap.exists()) {
      batch.set(stateRef, {
        ...DEFAULT_EVENT_STATE,
        activeJudgeEmails,
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;
    } else if (judge3NewlyBootstrapped || activeEmailsChanged) {
      batch.update(stateRef, {
        activeJudgeEmails,
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;
    }

    const teamCounterRef = doc(db, 'counters', 'teamSeq');
    const teamCounterSnap = await getDoc(teamCounterRef);
    if (!teamCounterSnap.exists()) {
      batch.set(teamCounterRef, { nextNumber: 1, updatedAt: serverTimestamp() });
      hasWrites = true;
    }

    const probCounterRef = doc(db, 'counters', 'problemSeq');
    const probCounterSnap = await getDoc(probCounterRef);
    if (!probCounterSnap.exists()) {
      batch.set(probCounterRef, { nextNumber: 1, updatedAt: serverTimestamp() });
      hasWrites = true;
    }

    if (hasWrites) {
      await batch.commit();
    }

    // Backfill permissions for existing teams, problems, and Round 1 / Round 2 evaluations
    try {
      const [teamSnaps, probSnaps, r1EvalSnaps] = await Promise.all([
        getDocs(collection(db, 'teams')),
        getDocs(collection(db, 'problemStatements')),
        getDocs(collection(db, 'evaluations')),
      ]);
      const syncBatch = writeBatch(db);
      let syncCount = 0;

      for (const ts of teamSnaps.docs) {
        const t = ts.data() as Team;
        const expected = computeTeamAllowedJudgeEmails(t, resolvedJudges);
        const current = t.assignedJudgeEmails ?? [];
        if (
          current.length !== expected.length ||
          expected.some((e) => !current.includes(e))
        ) {
          syncBatch.update(ts.ref, {
            assignedJudgeEmails: expected,
            updatedAt: serverTimestamp(),
          });
          syncCount++;
        }
      }

      for (const ps of probSnaps.docs) {
        const p = ps.data() as ProblemStatement;
        const current = p.allowedJudgeEmails ?? [];
        if (
          current.length !== activeJudgeEmails.length ||
          activeJudgeEmails.some((e) => !current.includes(e))
        ) {
          syncBatch.update(ps.ref, {
            allowedJudgeEmails: activeJudgeEmails,
            updatedAt: serverTimestamp(),
          });
          syncCount++;
        }
      }

      for (const es of r1EvalSnaps.docs) {
        const ev = es.data() as EvaluationRecord;
        const expectedViewers = Array.from(
          new Set([...activeJudgeEmails, ev.judgeEmail.toLowerCase()])
        ).slice(0, 3);
        const current = ev.viewerJudgeEmails ?? [];
        if (
          current.length !== expectedViewers.length ||
          expectedViewers.some((e) => !current.includes(e))
        ) {
          syncBatch.update(es.ref, {
            viewerJudgeEmails: expectedViewers,
            updatedAt: serverTimestamp(),
          });
          syncCount++;
        }
      }

      if (syncCount > 0) {
        await syncBatch.commit();
      }
    } catch (syncErr) {
      console.warn('Background team/evaluation permission sync skipped:', syncErr);
    }
  }, []);

  // Always-on public listeners
  useEffect(() => {
    const unsubConfig = onSnapshot(
      doc(db, 'eventConfig', 'public'),
      (snap) => {
        if (snap.exists()) {
          setPublicConfig(snap.data() as EventPublicConfig);
        } else {
          setPublicConfig(DEFAULT_PUBLIC_CONFIG);
        }
        setPublicConfigLoaded(true);
      },
      (err) => {
        setPublicConfigLoaded(true);
        handleFirestoreError(err, OperationType.GET, 'eventConfig/public');
      }
    );

    const unsubPublicTeams = onSnapshot(
      query(collection(db, 'publicTeams'), where('isPublic', '==', true)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as PublicTeamCard)
          .sort((a, b) => compareTeamIds(a.teamId, b.teamId));
        setPublicTeams(list);
        setPublicTeamsError(null);
        setPublicTeamsLoading(false);
      },
      (err) => {
        console.error('Public teams listener error:', err);
        setPublicTeamsError('Unable to load registered teams right now.');
        setPublicTeamsLoading(false);
      }
    );

    return () => {
      unsubConfig();
      unsubPublicTeams();
    };
  }, []);

  // Auth listener & server-verified role check
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthLoading(true);
      setFirebaseUser(user);
      setIsAdminAccount(false);
      setMatchedJudge(null);
      setDataReady(false);

      const isPasswordProvider = user?.providerData?.some(
        (p) => p.providerId === 'password'
      );

      if (!user || !user.email || (!user.emailVerified && !isPasswordProvider)) {
        setAuthLoading(false);
        return;
      }

      const emailLower = user.email.toLowerCase();
      let adminVerified = false;
      let judgeRecord: Judge | null = null;

      if (user.emailVerified) {
        try {
          if (emailLower === PRIMARY_ADMIN_EMAIL) {
            adminVerified = true;
            await bootstrapAdminDatabase(user);
          } else {
            const adminSnap = await getDoc(doc(db, 'admins', user.uid));
            if (adminSnap.exists()) {
              adminVerified = true;
            }
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `admins/${user.uid}`);
        }
      }

      try {
        const jq = query(
          collection(db, 'judges'),
          where('email', '==', emailLower)
        );
        const jSnaps = await getDocs(jq);
        if (!jSnaps.empty) {
          const candidate = jSnaps.docs[0].data() as Judge;
          if (!candidate.uid || candidate.uid === user.uid) {
            judgeRecord = candidate;
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'judges');
      }

      if (!adminVerified && judgeRecord) {
        if (!judgeRecord.active) {
          setLoginError(
            'Your Judge slot is currently turned off by the Event Admin.'
          );
          await signOut(auth);
          setIntendedLoginRole(null);
          setAuthLoading(false);
          return;
        }
        const adminIsOnline = await verifyAdminOnlineFromServer();
        if (!adminIsOnline) {
          setLoginError(
            'Judge portal login requires an Event Admin to be currently logged in on a device. Ask the Admin to sign in first.'
          );
          await signOut(auth);
          setIntendedLoginRole(null);
          setAuthLoading(false);
          return;
        }
      }

      setIsAdminAccount(adminVerified);
      setMatchedJudge(judgeRecord);

      if (intendedLoginRole === 'judge') {
        if (judgeRecord && judgeRecord.active) {
          setWorkspaceRoleOverride('judge');
          setActiveView('overview');
        } else if (adminVerified) {
          setLoginError(
            `Signed in as ${emailLower}, which is an Admin account and not currently assigned to an active Judge slot.`
          );
          setWorkspaceRoleOverride('admin');
        } else {
          setLoginError(
            `The account ${user.email} is not assigned to an active Judge slot. Ask the Event Admin to activate or provision Judge credentials in Settings.`
          );
        }
      } else if (intendedLoginRole === 'admin') {
        if (adminVerified) {
          setWorkspaceRoleOverride('admin');
          setActiveView('overview');
        } else {
          setLoginError(
            `The Google account ${emailLower} does not have Admin permissions.`
          );
        }
      } else {
        if (adminVerified) {
          setWorkspaceRoleOverride('admin');
        } else if (judgeRecord && judgeRecord.active) {
          setWorkspaceRoleOverride('judge');
          setActiveView('overview');
        }
      }

      if (intendedLoginRole && (adminVerified || (judgeRecord && judgeRecord.active))) {
        const auditId = makeId('audit');
        try {
          await setDoc(doc(db, 'auditLogs', auditId), {
            id: auditId,
            action: 'sign_in',
            actorEmail: emailLower,
            reason: `${adminVerified ? 'Admin' : 'Judge'} signed in`,
            details: `Successful ${intendedLoginRole} login${judgeRecord ? ` · slot ${judgeRecord.id}` : ''}`,
            createdAt: serverTimestamp(),
          });
        } catch (auditError) {
          console.warn('Could not write sign-in audit entry:', auditError);
        }
      }

      setIntendedLoginRole(null);
      setAuthLoading(false);
    });

    return () => unsub();
  }, [bootstrapAdminDatabase, intendedLoginRole, verifyAdminOnlineFromServer]);

  const firebaseUid = firebaseUser?.uid ?? '';
  const firebaseEmail = firebaseUser?.email?.toLowerCase() ?? '';
  const matchedJudgeKey = matchedJudge
    ? `${matchedJudge.id}:${matchedJudge.email.toLowerCase()}:${matchedJudge.active ? '1' : '0'}`
    : '';

  // Authenticated Firestore listeners
  useEffect(() => {
    if (!firebaseUid || !firebaseEmail) {
      return;
    }
    if (!isAdminAccount && !matchedJudgeKey) {
      return;
    }

    const emailLower = firebaseEmail;
    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'eventState', 'current'),
        (snap) => {
          if (snap.exists()) {
            const st = snap.data() as EventState;
            setEventState(st);
            if (st.round2Status !== 'not_started' && st.round1Status === 'completed') {
              setActiveRoundState('round2');
            }
          }
          setDataReady(true);
        },
        (err) => {
          handleFirestoreError(err, OperationType.GET, 'eventState/current');
        }
      )
    );

    if (isAdminAccount) {
      unsubs.push(
        onSnapshot(
          collection(db, 'teams'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as Team)
              .sort((a, b) => compareTeamIds(a.id, b.id));
            setTeams(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'teams')
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'problemStatements'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as ProblemStatement)
              .sort((a, b) => compareTeamIds(a.code, b.code));
            setProblemStatements(list);
          },
          (err) =>
            handleFirestoreError(err, OperationType.LIST, 'problemStatements')
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'allocationHistory'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as AllocationHistoryEntry)
              .reverse();
            setAllocationHistory(list);
          },
          (err) =>
            handleFirestoreError(err, OperationType.LIST, 'allocationHistory')
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'judges'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as Judge)
              .sort((a, b) => a.id.localeCompare(b.id));
            if (list.length > 0) setJudges(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'judges')
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'judgePresence'),
          (snap) => {
            setJudgePresence(snap.docs.map((d) => d.data() as JudgePresence));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'judgePresence')
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'evaluations'),
          (snap) => {
            setEvaluations(snap.docs.map((d) => d.data() as EvaluationRecord));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'evaluations')
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'auditLogs'),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as AuditLogEntry);
            list.sort((a, b) => b.id.localeCompare(a.id));
            setAuditLogs(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'auditLogs')
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'admins'),
          (snap) => {
            setAdmins(snap.docs.map((d) => d.data() as AdminUser));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'admins')
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'qrRegistrations'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as QrRegistrationSession)
              .sort((a, b) => b.expiresAtIso.localeCompare(a.expiresAtIso));
            setQrRegistrations(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'qrRegistrations')
        )
      );
    } else if (matchedJudgeKey) {
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'teams'),
            where('assignedJudgeEmails', 'array-contains', emailLower)
          ),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as Team)
              .sort((a, b) => compareTeamIds(a.id, b.id));
            setTeams(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'teams')
        )
      );
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'problemStatements'),
            where('allowedJudgeEmails', 'array-contains', emailLower)
          ),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as ProblemStatement)
              .sort((a, b) => compareTeamIds(a.code, b.code));
            setProblemStatements(list);
          },
          (err) =>
            handleFirestoreError(err, OperationType.LIST, 'problemStatements')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'judges'), where('email', '==', emailLower)),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as Judge);
            if (list.length > 0) {
              setJudges(list);
              const liveSelf = list[0];
              setMatchedJudge((prev) => {
                if (
                  prev &&
                  prev.id === liveSelf.id &&
                  prev.name === liveSelf.name &&
                  prev.shortName === liveSelf.shortName &&
                  prev.role === liveSelf.role &&
                  prev.username === liveSelf.username &&
                  prev.email === liveSelf.email &&
                  prev.uid === liveSelf.uid &&
                  prev.active === liveSelf.active
                ) {
                  return prev;
                }
                return liveSelf;
              });
              if (!liveSelf.active) {
                setLoginError(
                  'Your Judge slot was turned off by the Event Admin in Settings.'
                );
                void signOut(auth);
                setWorkspaceRoleOverride(null);
                setTeams([]);
                setEvaluations([]);
                setJudgePresence([]);
                setActiveView('overview');
              }
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'judges')
        )
      );
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'judgePresence'),
            where('viewerEmails', 'array-contains', emailLower)
          ),
          (snap) => {
            setJudgePresence(snap.docs.map((d) => d.data() as JudgePresence));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'judgePresence')
        )
      );

      // Merge own evaluations (Round 1 & 2) + peer Round 1 & Round 2 evaluations cleanly
      const ownMap = new Map<string, EvaluationRecord>();
      const peerEvalMap = new Map<string, EvaluationRecord>();
      const syncMergedEvals = () => {
        const merged = new Map<string, EvaluationRecord>(peerEvalMap);
        for (const [id, rec] of ownMap.entries()) {
          merged.set(id, rec);
        }
        setEvaluations(Array.from(merged.values()));
      };

      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'evaluations'),
            where('judgeEmail', '==', emailLower)
          ),
          (snap) => {
            ownMap.clear();
            for (const d of snap.docs) {
              const rec = d.data() as EvaluationRecord;
              ownMap.set(rec.id, rec);
            }
            syncMergedEvals();
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'evaluations')
        )
      );

      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'evaluations'),
            where('round', 'in', ['round1', 'round2']),
            where('viewerJudgeEmails', 'array-contains', emailLower)
          ),
          (snap) => {
            peerEvalMap.clear();
            for (const d of snap.docs) {
              const rec = d.data() as EvaluationRecord;
              peerEvalMap.set(rec.id, rec);
            }
            syncMergedEvals();
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'evaluations')
        )
      );
    }

    return () => {
      for (const u of unsubs) u();
    };
  }, [firebaseUid, firebaseEmail, isAdminAccount, matchedJudgeKey]);

  // Keep selectedTeamId & selectedAgentXecTeamId valid as teams load
  useEffect(() => {
    if (teams.length > 0 && !teams.some((t) => t.id === selectedTeamId)) {
      setSelectedTeamId(teams[0].id);
    }
    const shortlisted = teams.filter((t) => t.shortlisted);
    if (
      shortlisted.length > 0 &&
      !shortlisted.some((t) => t.id === selectedAgentXecTeamId)
    ) {
      setSelectedAgentXecTeamId(shortlisted[0].id);
    }
  }, [teams, selectedTeamId, selectedAgentXecTeamId]);

  // Keep Admin online heartbeat alive across devices while Admin is signed in
  useEffect(() => {
    if (!firebaseUser || !isAdminAccount || !dataReady) return;

    const sendHeartbeat = async () => {
      try {
        await updateDoc(doc(db, 'eventConfig', 'public'), {
          adminSessionActive: true,
          adminLastHeartbeatAtIso: new Date().toISOString(),
          adminSessionId: adminSessionIdRef.current,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Admin heartbeat update skipped:', err);
      }
    };

    void sendHeartbeat();
    const intervalId = window.setInterval(() => {
      void sendHeartbeat();
    }, 25_000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void sendHeartbeat();
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [firebaseUser, isAdminAccount, dataReady]);

  // Safeguard watchdog: sign out Judge sessions automatically if Admin signs out or goes offline
  useEffect(() => {
    if (
      !firebaseUser ||
      isAdminAccount ||
      !matchedJudge ||
      !publicConfigLoaded ||
      adminKickInFlightRef.current
    ) {
      return;
    }
    if (isAdminCurrentlyOnline(publicConfig, presenceNowMs)) {
      return;
    }

    adminKickInFlightRef.current = true;
    void (async () => {
      try {
        const stillOnline = await verifyAdminOnlineFromServer();
        if (stillOnline) return;
        setLoginError(
          'Admin signed out — Judge portal access is locked until an Event Admin logs back in.'
        );
        await signOut(auth);
        setWorkspaceRoleOverride(null);
        setTeams([]);
        setEvaluations([]);
        setJudgePresence([]);
        setAuditLogs([]);
        setAllocationHistory([]);
        setProblemStatements([]);
        setActiveView('overview');
      } finally {
        adminKickInFlightRef.current = false;
      }
    })();
  }, [
    firebaseUser,
    isAdminAccount,
    matchedJudge,
    publicConfig,
    publicConfigLoaded,
    presenceNowMs,
    verifyAdminOnlineFromServer,
  ]);

  const signInWithGoogle = useCallback(
    async (intendedRole: 'admin' | 'judge') => {
      setLoginError(null);
      if (intendedRole === 'judge') {
        const online = await verifyAdminOnlineFromServer();
        if (!online) {
          setLoginError(
            'Judge portal login is locked because no Event Admin is currently logged in. Ask the Admin to sign in first.'
          );
          return;
        }
      }
      setIntendedLoginRole(intendedRole);
      try {
        await signInWithPopup(auth, googleProvider);
      } catch (err) {
        setIntendedLoginRole(null);
        const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
        setLoginError(msg);
      }
    },
    [verifyAdminOnlineFromServer]
  );

  const signInJudgeWithCredentials = useCallback(
    async (username: string, password: string) => {
      setLoginError(null);
      const authEmail = judgeUsernameToEmail(username);
      if (!authEmail || !password) {
        throw new Error('Enter both username and password.');
      }
      const adminIsOnline = await verifyAdminOnlineFromServer();
      if (!adminIsOnline) {
        throw new Error(
          'Judge sign-in is locked because no Event Admin is currently logged in on any device. Ask the Admin to log in first.'
        );
      }
      setIntendedLoginRole('judge');
      try {
        await signInWithEmailAndPassword(auth, authEmail, password);
      } catch (err: unknown) {
        setIntendedLoginRole(null);
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (code === 'auth/operation-not-allowed') {
          throw new Error(
            'Email/Password sign-in is disabled in Firebase Authentication. Enable the Email/Password sign-in provider in Firebase Console -> Authentication -> Sign-in method.'
          );
        }
        if (
          code === 'auth/invalid-credential' ||
          code === 'auth/wrong-password' ||
          code === 'auth/user-not-found'
        ) {
          throw new Error(
            'Invalid username or password, or Judge credentials have not been provisioned by the Admin yet.'
          );
        }
        throw new Error(
          err instanceof Error ? err.message : 'Judge sign-in failed.'
        );
      }
    },
    [verifyAdminOnlineFromServer]
  );

  const setActiveEvaluationPresence = useCallback(
    async (teamId: string | null, round: RoundPhase | '') => {
      if (!matchedJudge || !auth.currentUser?.email) return;
      const emailLower = (matchedJudge.email || auth.currentUser.email).toLowerCase();
      const viewerEmails = Array.from(
        new Set([
          ...eventState.activeJudgeEmails.map((e) => e.toLowerCase()),
          emailLower,
        ])
      ).slice(0, 3);
      try {
        await setDoc(doc(db, 'judgePresence', matchedJudge.id), {
          judgeId: matchedJudge.id,
          judgeName: matchedJudge.name,
          shortName: matchedJudge.shortName,
          judgeEmail: emailLower,
          activeTeamId: teamId ?? '',
          round: teamId ? round : '',
          active: Boolean(teamId),
          viewerEmails,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Could not update judge presence:', err);
      }
    },
    [matchedJudge, eventState.activeJudgeEmails]
  );

  // Keep signed-in Judge online heartbeat visible on Overview/workspace views
  useEffect(() => {
    if (
      !firebaseUid ||
      isAdminAccount ||
      !matchedJudge ||
      !matchedJudge.active ||
      !dataReady ||
      activeView === 'evaluate-r1' ||
      activeView === 'agentxec'
    ) {
      return;
    }

    void setActiveEvaluationPresence(null, '');
    const heartbeat = window.setInterval(() => {
      void setActiveEvaluationPresence(null, '');
    }, 30_000);

    const handleVisible = () => {
      if (document.visibilityState === 'visible') {
        void setActiveEvaluationPresence(null, '');
      }
    };
    window.addEventListener('focus', handleVisible);
    document.addEventListener('visibilitychange', handleVisible);

    return () => {
      window.clearInterval(heartbeat);
      window.removeEventListener('focus', handleVisible);
      document.removeEventListener('visibilitychange', handleVisible);
    };
  }, [
    firebaseUid,
    isAdminAccount,
    matchedJudge,
    dataReady,
    activeView,
    setActiveEvaluationPresence,
  ]);

  const signOutAccount = useCallback(async () => {
    const user = auth.currentUser;
    if (matchedJudge && user?.email) {
      try {
        await deleteDoc(doc(db, 'judgePresence', matchedJudge.id));
      } catch {
        await setActiveEvaluationPresence(null, '');
      }
    }
    if (isAdminAccount && user?.email) {
      try {
        await updateDoc(doc(db, 'eventConfig', 'public'), {
          adminSessionActive: false,
          adminLastHeartbeatAtIso: '',
          adminSessionId: '',
          updatedAt: serverTimestamp(),
        });
      } catch (pubErr) {
        console.warn('Could not clear admin session status on sign-out:', pubErr);
      }
    }
    if (user?.email) {
      const auditId = makeId('audit');
      try {
        await setDoc(doc(db, 'auditLogs', auditId), {
          id: auditId,
          action: 'sign_out',
          actorEmail: user.email.toLowerCase(),
          reason: 'User signed out',
          details: 'Workspace session ended by user action.',
          createdAt: serverTimestamp(),
        });
      } catch (auditError) {
        console.warn('Could not write sign-out audit entry:', auditError);
      }
    }
    await signOut(auth);
    setWorkspaceRoleOverride(null);
    setTeams([]);
    setEvaluations([]);
    setJudgePresence([]);
    setAuditLogs([]);
    setAllocationHistory([]);
    setProblemStatements([]);
    setQrRegistrations([]);
    setActiveView('overview');
  }, [isAdminAccount, matchedJudge, setActiveEvaluationPresence]);

  const navigate = useCallback(
    (view: ViewId, teamId?: string) => {
      if (teamId) {
        if (view === 'agentxec') {
          setSelectedAgentXecTeamId(teamId);
        } else {
          setSelectedTeamId(teamId);
        }
      }
      setActiveView(view);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const setActiveRound = useCallback((round: RoundPhase) => {
    setActiveRoundState(round);
  }, []);

  const writeAuditEntry = useCallback(
    async (action: AuditActionType, reason: string, details: string) => {
      const actorEmail = (auth.currentUser?.email ?? '').toLowerCase();
      const id = makeId('audit');
      try {
        await setDoc(doc(db, 'auditLogs', id), {
          id,
          action,
          actorEmail,
          reason: reason.trim(),
          details: details.trim(),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `auditLogs/${id}`);
      }
    },
    []
  );

  const syncAllTeamAndProblemPermissions = useCallback(
    async (
      nextState: EventState,
      nextJudges: Judge[],
      nextTeams?: Team[],
      nextProblems?: ProblemStatement[]
    ) => {
      const activeEmails = nextJudges
        .filter((j) => j.active && j.email.trim().length > 0)
        .map((j) => j.email.trim().toLowerCase())
        .slice(0, 3);

      // Update eventState/current first so round lifecycle & activeJudgeEmails are never blocked by legacy team/problem/eval docs
      await setDoc(
        doc(db, 'eventState', 'current'),
        {
          round1Status: nextState.round1Status,
          round2Status: nextState.round2Status,
          finalResultsPublished: nextState.finalResultsPublished,
          shortlistConfirmed: nextState.shortlistConfirmed,
          round2ScoringMode: nextState.round2ScoringMode,
          round2ExceptionJudgeId: nextState.round2ExceptionJudgeId || '',
          activeJudgeEmails: activeEmails,
          manualFinalOrder: nextState.manualFinalOrder ?? [],
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      const pendingUpdates: Array<{
        ref: ReturnType<typeof doc>;
        data: Record<string, unknown>;
      }> = [];

      const teamList = nextTeams ?? teams;
      for (const team of teamList) {
        const allowed = computeTeamAllowedJudgeEmails(team, nextJudges);
        const current = team.assignedJudgeEmails ?? [];
        const differs =
          current.length !== allowed.length ||
          allowed.some((email) => !current.includes(email));
        if (differs) {
          pendingUpdates.push({
            ref: doc(db, 'teams', team.id),
            data: {
              assignedJudgeEmails: allowed,
              updatedAt: serverTimestamp(),
            },
          });
        }
      }

      const probList = nextProblems ?? problemStatements;
      for (const prob of probList) {
        const current = prob.allowedJudgeEmails ?? [];
        const differs =
          current.length !== activeEmails.length ||
          activeEmails.some((email) => !current.includes(email));
        if (differs) {
          pendingUpdates.push({
            ref: doc(db, 'problemStatements', prob.code),
            data: {
              allowedJudgeEmails: activeEmails,
              updatedAt: serverTimestamp(),
            },
          });
        }
      }

      for (const ev of evaluations) {
        if (ev.round === 'round1' || ev.round === 'round2') {
          const viewerJudgeEmails = Array.from(
            new Set([...activeEmails, ev.judgeEmail.toLowerCase()])
          ).slice(0, 3);
          const judgeObj = nextJudges.find((j) => j.id === ev.judgeId);
          const nextShortName =
            judgeObj?.shortName || ev.judgeShortName || ev.judgeId.toUpperCase();
          const current = ev.viewerJudgeEmails ?? [];
          const differs =
            current.length !== viewerJudgeEmails.length ||
            viewerJudgeEmails.some((email) => !current.includes(email)) ||
            ev.judgeShortName !== nextShortName;
          if (differs) {
            pendingUpdates.push({
              ref: doc(db, 'evaluations', ev.id),
              data: {
                viewerJudgeEmails,
                judgeShortName: nextShortName,
                updatedAt: serverTimestamp(),
              },
            });
          }
        }
      }

      const CHUNK_SIZE = 350;
      for (let i = 0; i < pendingUpdates.length; i += CHUNK_SIZE) {
        const chunk = pendingUpdates.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(db);
        for (const item of chunk) {
          batch.update(item.ref, item.data);
        }
        try {
          await batch.commit();
        } catch (chunkErr) {
          console.warn(
            'Batch permission sync hit a legacy record; applying per-document fallback:',
            chunkErr
          );
          await Promise.allSettled(
            chunk.map((item) => updateDoc(item.ref, item.data))
          );
        }
      }
    },
    [teams, problemStatements, evaluations]
  );

  const updatePublicEventConfig = useCallback(
    async (updates: Partial<EventPublicConfig>) => {
      const next: EventPublicConfig = {
        ...publicConfig,
        ...updates,
      };
      try {
        await setDoc(doc(db, 'eventConfig', 'public'), {
          eventTitle: next.eventTitle.trim(),
          eventSubtitle: next.eventSubtitle.trim(),
          description: next.description.trim(),
          dateLabel: next.dateLabel.trim(),
          timeLabel: next.timeLabel.trim(),
          venue: next.venue.trim(),
          eventStartIso: next.eventStartIso.trim(),
          eventEndIso: next.eventEndIso.trim(),
          round1Status: next.round1Status,
          round2Status: next.round2Status,
          finalResultsPublished: next.finalResultsPublished,
          publishedStandings: next.publishedStandings ?? [],
          round1DurationMinutes: next.round1DurationMinutes ?? 30,
          round2DurationMinutes: next.round2DurationMinutes ?? 45,
          round1EndsAtIso: next.round1EndsAtIso ?? '',
          round2EndsAtIso: next.round2EndsAtIso ?? '',
          activeRoundCountdownEndsAtIso: next.activeRoundCountdownEndsAtIso ?? '',
          activeCountdownLabel: next.activeCountdownLabel ?? '',
          adminSessionActive: isAdminAccount ? true : Boolean(next.adminSessionActive),
          adminLastHeartbeatAtIso: isAdminAccount
            ? new Date().toISOString()
            : next.adminLastHeartbeatAtIso ?? '',
          adminSessionId: isAdminAccount
            ? adminSessionIdRef.current
            : next.adminSessionId ?? '',
          updatedAt: serverTimestamp(),
        });
        await writeAuditEntry(
          'update_event_config',
          'Admin updated public event configuration',
          `Updated fields: ${Object.keys(updates).join(', ')}`
        );
        showToast('Public DATAVERSE event details updated', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'eventConfig/public');
      }
    },
    [isAdminAccount, publicConfig, showToast, writeAuditEntry]
  );

  const setRoundDuration = useCallback(
    async (round: 'round1' | 'round2', minutes: number) => {
      const clean = Math.min(360, Math.max(1, Math.round(minutes)));
      try {
        await updateDoc(doc(db, 'eventConfig', 'public'), {
          [round === 'round1' ? 'round1DurationMinutes' : 'round2DurationMinutes']: clean,
          updatedAt: serverTimestamp(),
        });
        await writeAuditEntry(
          'update_event_config',
          `Admin changed ${round === 'round1' ? 'Round 1' : 'Round 2'} duration`,
          `Configured allowance: ${clean} minutes`
        );
        showToast(
          `${round === 'round1' ? 'Round 1' : 'Round 2'} time allowance set to ${clean} min`,
          'success'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'eventConfig/public');
      }
    },
    [showToast, writeAuditEntry]
  );

  const registerTeam = useCallback(
    async (input: {
      name: string;
      collegeName: string;
      departmentName: string;
      applicationType: ApplicationType;
      members: string[];
      memberContacts: TeamMemberContact[];
      registrationStatus: RegistrationStatus;
      problemCode?: string;
      },
      options?: {
        silent?: boolean;
        reservedNumbers?: Set<number>;
        existingKeys?: Set<string>;
      }
    ): Promise<string> => {
      const cleanName = input.name.trim().slice(0, 100);
      const cleanCollege = input.collegeName.trim().slice(0, 160);
      const cleanDepartment = input.departmentName.trim().slice(0, 120);
      const cleanContacts = sanitizeMemberContacts(input.memberContacts ?? []);
      const cleanMembers = cleanContacts.map((c) => c.name).filter(Boolean).slice(0, 3);
      const cleanProblemCode = (input.problemCode || '').trim();
      if (!cleanName || !cleanCollege || !cleanDepartment || cleanContacts.length === 0) {
        throw new Error(
          'Team name, college name, department name, and 1 to 3 students are required.'
        );
      }
      for (let i = 0; i < cleanContacts.length; i++) {
        const c = cleanContacts[i];
        if (!c.name) {
          throw new Error(`Student ${i + 1} full name is required.`);
        }
        if (i === 0) {
          if (!isValidStudentEmail(c.email)) {
            throw new Error(`Enter a valid Email ID for Student 1 (${c.name}).`);
          }
          if (!isValidStudentMobile(c.mobile)) {
            throw new Error(
              `Enter a valid 10 to 15 digit Mobile Number for Student 1 (${c.name}).`
            );
          }
        } else {
          if (c.email && !isValidStudentEmail(c.email)) {
            throw new Error(
              `Enter a valid Email ID for Student ${i + 1} (${c.name}) or leave it blank.`
            );
          }
          if (c.mobile && !isValidStudentMobile(c.mobile)) {
            throw new Error(
              `Enter a valid 10 to 15 digit Mobile Number for Student ${i + 1} (${c.name}) or leave it blank.`
            );
          }
        }
      }
      const duplicateKey = collegeDepartmentKey(cleanCollege, cleanDepartment);
      const isDuplicateCollegeDepartment = options?.existingKeys
        ? options.existingKeys.has(duplicateKey)
        : teams.some((team) => team.collegeDepartmentKey === duplicateKey);
      const reviewStatus: TeamReviewStatus = isDuplicateCollegeDepartment ? 'pending' : 'approved';
      const applicationType: ApplicationType = input.applicationType === 'on_spot' ? 'on_spot' : 'online';

      const counterRef = doc(db, 'counters', 'teamSeq');
      const initialUsed = options?.reservedNumbers
        ? options.reservedNumbers
        : getUsedTeamNumbers(teams);
      let firstAvailable = 1;
      while (initialUsed.has(firstAvailable)) {
        firstAvailable += 1;
      }
      let claimedCandidate = firstAvailable;
      let generatedId = formatTeamId(firstAvailable);

      try {
        await runTransaction(db, async (tx) => {
          // Read before any writes — always claim the lowest unused AG-XX slot atomically.
          let candidate = firstAvailable;
          let candidateId = formatTeamId(candidate);
          while (
            (options?.reservedNumbers?.has(candidate) ?? false) ||
            (await tx.get(doc(db, 'teams', candidateId))).exists()
          ) {
            candidate += 1;
            candidateId = formatTeamId(candidate);
          }
          claimedCandidate = candidate;
          generatedId = candidateId;

          let problemExists = false;
          if (cleanProblemCode) {
            const probSnap = await tx.get(doc(db, 'problemStatements', cleanProblemCode));
            problemExists = probSnap.exists();
          }

          const allowedEmails = computeTeamAllowedJudgeEmails(
            {
              registrationStatus: input.registrationStatus,
              reviewStatus,
            },
            judges
          );

          const usedAfter = options?.reservedNumbers
            ? new Set(options.reservedNumbers)
            : getUsedTeamNumbers(teams);
          usedAfter.add(candidate);
          let nextCounter = 1;
          while (usedAfter.has(nextCounter)) {
            nextCounter += 1;
          }

          tx.set(counterRef, {
            nextNumber: nextCounter,
            updatedAt: serverTimestamp(),
          });

          tx.set(doc(db, 'teams', generatedId), {
            id: generatedId,
            name: cleanName,
            collegeName: cleanCollege,
            departmentName: cleanDepartment,
            collegeDepartmentKey: duplicateKey,
            applicationType,
            reviewStatus,
            members: cleanMembers,
            memberContacts: cleanContacts,
            registrationStatus: input.registrationStatus,
            problemCode: cleanProblemCode,
            shortlisted: false,
            assignedJudgeEmails: allowedEmails,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          if (reviewStatus === 'approved') {
            tx.set(doc(db, 'publicTeams', generatedId), {
              teamId: generatedId,
              name: input.name.trim(),
              initials: getTeamInitials(input.name),
              registrationStatus: input.registrationStatus,
              isPublic: true,
              updatedAt: serverTimestamp(),
            });
          }

          if (cleanProblemCode && problemExists) {
            tx.update(doc(db, 'problemStatements', cleanProblemCode), {
              assignedTeamId: generatedId,
              assignedTeamIds: arrayUnion(generatedId),
              updatedAt: serverTimestamp(),
            });
          }
        });

        options?.reservedNumbers?.add(claimedCandidate);
        options?.existingKeys?.add(duplicateKey);

        await writeAuditEntry(
          'manage_team',
          `Admin registered ${generatedId}`,
          `${cleanName} · ${cleanCollege} · ${cleanDepartment} · ${applicationType} · ${reviewStatus} · ${cleanMembers.length} member(s) · problem ${cleanProblemCode || 'unassigned'}`
        );
        if (!options?.silent) {
          showToast(
            isDuplicateCollegeDepartment
              ? `Registered ${generatedId} — ${input.name.trim()} (Review Needed: same college + department)`
              : `Registered ${generatedId} — ${input.name.trim()}`,
            isDuplicateCollegeDepartment ? 'warning' : 'success'
          );
        }
        return generatedId;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `teams/${generatedId}`);
      }
    },
    [judges, teams, showToast, writeAuditEntry]
  );

  const updateTeamDetails = useCallback(
    async (
      teamId: string,
      updates: {
        name: string;
        collegeName: string;
        departmentName: string;
        applicationType: ApplicationType;
        members: string[];
        memberContacts: TeamMemberContact[];
        registrationStatus: RegistrationStatus;
        problemCode?: string;
      }
    ) => {
      const existingTeam = teams.find((t) => t.id === teamId);
      if (!existingTeam) return;
      const cleanName = updates.name.trim().slice(0, 100);
      const cleanCollege = updates.collegeName.trim().slice(0, 160);
      const cleanDepartment = updates.departmentName.trim().slice(0, 120);
      const cleanContacts = sanitizeMemberContacts(updates.memberContacts ?? []);
      const cleanMembers = cleanContacts.map((c) => c.name).filter(Boolean).slice(0, 3);
      if (!cleanName || !cleanCollege || !cleanDepartment || cleanContacts.length === 0) {
        throw new Error(
          'Team name, college name, department name, and 1 to 3 students are required.'
        );
      }
      for (let i = 0; i < cleanContacts.length; i++) {
        const c = cleanContacts[i];
        if (!c.name) {
          throw new Error(`Student ${i + 1} full name is required.`);
        }
        if (i === 0) {
          if (!isValidStudentEmail(c.email)) {
            throw new Error(`Enter a valid Email ID for Student 1 (${c.name}).`);
          }
          if (!isValidStudentMobile(c.mobile)) {
            throw new Error(
              `Enter a valid 10 to 15 digit Mobile Number for Student 1 (${c.name}).`
            );
          }
        } else {
          if (c.email && !isValidStudentEmail(c.email)) {
            throw new Error(
              `Enter a valid Email ID for Student ${i + 1} (${c.name}) or leave it blank.`
            );
          }
          if (c.mobile && !isValidStudentMobile(c.mobile)) {
            throw new Error(
              `Enter a valid 10 to 15 digit Mobile Number for Student ${i + 1} (${c.name}) or leave it blank.`
            );
          }
        }
      }
      const duplicateKey = collegeDepartmentKey(cleanCollege, cleanDepartment);
      const isDuplicateCollegeDepartment = teams.some(
        (team) => team.id !== teamId && team.collegeDepartmentKey === duplicateKey
      );
      const reviewStatus: TeamReviewStatus = isDuplicateCollegeDepartment
        ? 'pending'
        : existingTeam.reviewStatus === 'rejected'
        ? 'rejected'
        : 'approved';
      const applicationType: ApplicationType =
        updates.applicationType === 'on_spot' ? 'on_spot' : 'online';

      const allowedEmails = computeTeamAllowedJudgeEmails(
        {
          registrationStatus: updates.registrationStatus,
          reviewStatus,
        },
        judges
      );

      const nextProblemCode =
        updates.problemCode !== undefined
          ? updates.problemCode.trim()
          : (existingTeam.problemCode || '');

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'teams', teamId), {
          name: cleanName,
          collegeName: cleanCollege,
          departmentName: cleanDepartment,
          collegeDepartmentKey: duplicateKey,
          applicationType,
          reviewStatus,
          members: cleanMembers,
          memberContacts: cleanContacts,
          registrationStatus: updates.registrationStatus,
          problemCode: nextProblemCode,
          assignedJudgeEmails: allowedEmails,
          updatedAt: serverTimestamp(),
        });
        if (reviewStatus === 'approved') {
          batch.set(doc(db, 'publicTeams', teamId), {
            teamId,
            name: cleanName,
            initials: getTeamInitials(cleanName),
            registrationStatus: updates.registrationStatus,
            isPublic: true,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.delete(doc(db, 'publicTeams', teamId));
        }

        if (updates.problemCode !== undefined && updates.problemCode !== existingTeam.problemCode) {
          if (existingTeam.problemCode) {
            batch.update(doc(db, 'problemStatements', existingTeam.problemCode), {
              assignedTeamIds: arrayRemove(teamId),
              updatedAt: serverTimestamp(),
            });
          }
          if (nextProblemCode) {
            batch.update(doc(db, 'problemStatements', nextProblemCode), {
              assignedTeamId: teamId,
              assignedTeamIds: arrayUnion(teamId),
              updatedAt: serverTimestamp(),
            });
          }
        }

        await batch.commit();
        await writeAuditEntry(
          'manage_team',
          `Admin updated ${teamId}`,
          `${cleanName} · status ${updates.registrationStatus} · problem ${nextProblemCode || 'unassigned'}`
        );
        showToast(`Updated ${teamId}`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `teams/${teamId}`);
      }
    },
    [teams, judges, showToast, writeAuditEntry]
  );

  const reviewTeamRegistration = useCallback(
    async (teamId: string, decision: 'approved' | 'rejected') => {
      const team = teams.find((t) => t.id === teamId);
      if (!team) return;
      const nextAllowed = computeTeamAllowedJudgeEmails(
        { ...team, reviewStatus: decision },
        judges
      );
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'teams', teamId), {
          reviewStatus: decision,
          assignedJudgeEmails: nextAllowed,
          updatedAt: serverTimestamp(),
        });
        if (decision === 'approved') {
          batch.set(doc(db, 'publicTeams', teamId), {
            teamId,
            name: team.name,
            initials: getTeamInitials(team.name),
            registrationStatus: team.registrationStatus,
            isPublic: true,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.delete(doc(db, 'publicTeams', teamId));
        }
        await batch.commit();
        await writeAuditEntry(
          'review_registration',
          `Admin ${decision} registration ${teamId}`,
          `${team.name} · ${team.collegeName ?? ''} · ${team.departmentName ?? ''}`
        );
        showToast(
          decision === 'approved'
            ? `${teamId} accepted and is now an active team`
            : `${teamId} rejected and kept out of judging`,
          decision === 'approved' ? 'success' : 'warning'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `teams/${teamId}`);
      }
    },
    [teams, judges, showToast, writeAuditEntry]
  );

  const deleteTeam = useCallback(
    async (teamId: string) => {
      const existingTeam = teams.find((t) => t.id === teamId);
      if (!existingTeam) return;

      const remainingTeams = teams.filter((t) => t.id !== teamId);
      const nextCounter = getLowestAvailableTeamNumber(remainingTeams);

      try {
        const batch = writeBatch(db);
        if (existingTeam.problemCode) {
          const prob = problemStatements.find((p) => p.code === existingTeam.problemCode);
          const remainingAssigned = (prob?.assignedTeamIds ?? []).filter((id) => id !== teamId);
          batch.update(doc(db, 'problemStatements', existingTeam.problemCode), {
            ...(prob?.assignedTeamId === teamId
              ? { assignedTeamId: remainingAssigned[0] ?? '' }
              : {}),
            assignedTeamIds: arrayRemove(teamId),
            updatedAt: serverTimestamp(),
          });
        }
        batch.delete(doc(db, 'teams', teamId));
        batch.delete(doc(db, 'publicTeams', teamId));

        const teamEvals = evaluations.filter((e) => e.teamId === teamId);
        for (const ev of teamEvals) {
          batch.delete(doc(db, 'evaluations', ev.id));
        }

        batch.set(doc(db, 'counters', 'teamSeq'), {
          nextNumber: nextCounter,
          updatedAt: serverTimestamp(),
        });

        await batch.commit();
        await writeAuditEntry(
          'manage_team',
          `Admin deleted ${teamId}`,
          `${existingTeam.name} · deleted ${teamEvals.length} evaluation record(s) · freed ${existingTeam.problemCode || 'no chit'} · next slot ${formatTeamId(nextCounter)}`
        );
        showToast(
          `Team ${teamId} (${existingTeam.name}) deleted — next free ID is ${formatTeamId(nextCounter)}`,
          'success'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `teams/${teamId}`);
      }
    },
    [teams, problemStatements, evaluations, showToast, writeAuditEntry]
  );

  const resequenceTeamIds = useCallback(async () => {
    if (!isAdminAccount) return;
    const sorted = [...teams].sort((a, b) => compareTeamIds(a.id, b.id));
    const moves = sorted
      .map((team, idx) => ({
        team,
        oldId: team.id,
        newId: formatTeamId(idx + 1),
      }))
      .filter((m) => m.oldId !== m.newId);

    if (moves.length === 0) {
      showToast('Team IDs are already continuous in numerical order.', 'info');
      return;
    }

    const movedOldIds = new Set(moves.map((m) => m.oldId));
    if (evaluations.some((ev) => movedOldIds.has(ev.teamId))) {
      showToast(
        'Teams with existing judge marks keep their IDs so marks stay linked. Next registration will fill the missing slot.',
        'warning'
      );
      return;
    }

    for (const m of moves) {
      const primary = m.team.memberContacts?.[0];
      if (
        !(m.team.collegeName ?? '').trim() ||
        !primary ||
        !isValidStudentEmail(primary.email) ||
        !isValidStudentMobile(primary.mobile)
      ) {
        showToast(
          `Cannot auto-renumber ${m.oldId} because it is missing full college/primary contact details.`,
          'warning'
        );
        return;
      }
    }

    const idMap = new Map<string, string>(moves.map((m) => [m.oldId, m.newId]));

    try {
      for (const m of moves) {
        const destSnap = await getDoc(doc(db, 'teams', m.newId));
        if (destSnap.exists()) {
          showToast(
            `Target slot ${m.newId} already exists in Firestore; refresh and try again.`,
            'warning'
          );
          return;
        }

        const cleanName = m.team.name.trim().slice(0, 100);
        const cleanCollege = (m.team.collegeName ?? '').trim().slice(0, 160);
        const cleanDepartment = (m.team.departmentName ?? '').trim().slice(0, 120);
        const cleanContacts = sanitizeMemberContacts(m.team.memberContacts ?? []);
        const cleanMembers = cleanContacts.map((c) => c.name).filter(Boolean).slice(0, 3);
        const duplicateKey =
          m.team.collegeDepartmentKey ??
          collegeDepartmentKey(cleanCollege, cleanDepartment);
        const applicationType: ApplicationType =
          m.team.applicationType === 'on_spot' ? 'on_spot' : 'online';
        const reviewStatus: TeamReviewStatus = m.team.reviewStatus ?? 'approved';

        const moveBatch = writeBatch(db);
        moveBatch.set(doc(db, 'teams', m.newId), {
          id: m.newId,
          name: cleanName,
          collegeName: cleanCollege,
          departmentName: cleanDepartment,
          collegeDepartmentKey: duplicateKey,
          applicationType,
          reviewStatus,
          members: cleanMembers,
          memberContacts: cleanContacts,
          registrationStatus: m.team.registrationStatus,
          problemCode: m.team.problemCode || '',
          shortlisted: Boolean(m.team.shortlisted),
          assignedJudgeEmails: m.team.assignedJudgeEmails ?? [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        moveBatch.delete(doc(db, 'teams', m.oldId));

        if (reviewStatus === 'approved') {
          moveBatch.set(doc(db, 'publicTeams', m.newId), {
            teamId: m.newId,
            name: cleanName,
            initials: getTeamInitials(cleanName),
            registrationStatus: m.team.registrationStatus,
            isPublic: true,
            updatedAt: serverTimestamp(),
          });
        }
        moveBatch.delete(doc(db, 'publicTeams', m.oldId));
        await moveBatch.commit();
      }

      const finalBatch = writeBatch(db);
      for (const prob of problemStatements) {
        const oldPrimary = prob.assignedTeamId;
        const oldList = prob.assignedTeamIds ?? [];
        const primaryChanged = Boolean(oldPrimary && idMap.has(oldPrimary));
        const listChanged = oldList.some((id) => idMap.has(id));
        if (primaryChanged || listChanged) {
          const nextPrimary = oldPrimary ? (idMap.get(oldPrimary) ?? oldPrimary) : '';
          const nextList = Array.from(
            new Set(oldList.map((id) => idMap.get(id) ?? id))
          );
          finalBatch.update(doc(db, 'problemStatements', prob.code), {
            assignedTeamId: nextPrimary,
            assignedTeamIds: nextList,
            updatedAt: serverTimestamp(),
          });
        }
      }

      if (eventState.manualFinalOrder && eventState.manualFinalOrder.some((id) => idMap.has(id))) {
        finalBatch.update(doc(db, 'eventState', 'current'), {
          manualFinalOrder: eventState.manualFinalOrder.map((id) => idMap.get(id) ?? id),
          updatedAt: serverTimestamp(),
        });
      }

      const nextCounter = sorted.length + 1;
      finalBatch.set(doc(db, 'counters', 'teamSeq'), {
        nextNumber: nextCounter,
        updatedAt: serverTimestamp(),
      });
      await finalBatch.commit();

      await writeAuditEntry(
        'manage_team',
        `Admin renumbered ${moves.length} team ID(s) sequentially`,
        moves.map((m) => `${m.oldId} -> ${m.newId}`).join(', ')
      );
      showToast(
        `Team IDs compacted sequentially (AG-01 to ${formatTeamId(sorted.length)})`,
        'success'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'teams');
    }
  }, [isAdminAccount, teams, evaluations, problemStatements, eventState, showToast, writeAuditEntry]);

  const createQrRegistrationSession = useCallback(async () => {
    const actorEmail = (auth.currentUser?.email ?? '').toLowerCase();
    if (!isAdminAccount || !actorEmail) {
      throw new Error('Only an authenticated Admin can generate QR registration sessions.');
    }

    const nowMs = Date.now();
    const activeOpen = qrRegistrations
      .filter(
        (q) =>
          q.status === 'open' &&
          Date.parse(q.expiresAtIso) > nowMs
      )
      .sort((a, b) => a.expiresAtIso.localeCompare(b.expiresAtIso));

    // Guardrail: cap simultaneous open QR tokens to 5 by retiring oldest open sessions.
    if (activeOpen.length >= 5) {
      const toRetire = activeOpen.slice(0, activeOpen.length - 4);
      await Promise.allSettled(
        toRetire.map((q) =>
          updateDoc(doc(db, 'qrRegistrations', q.token), {
            status: 'cancelled',
            updatedAt: serverTimestamp(),
          })
        )
      );
    }

    const token = generateQrToken();
    const expiresAtMs = nowMs + 10 * 60 * 1000;
    const expiresAtIso = new Date(expiresAtMs).toISOString();
    const collegeSuggestions = Array.from(
      new Set(
        teams
          .map((t) => (t.collegeName ?? '').trim().slice(0, 160))
          .filter(Boolean)
      )
    )
      .sort((a, b) => a.localeCompare(b))
      .slice(0, 150);

    try {
      await setDoc(doc(db, 'qrRegistrations', token), {
        token,
        status: 'open',
        createdByEmail: actorEmail,
        expiresAtIso,
        expiresAt: Timestamp.fromMillis(expiresAtMs),
        collegeSuggestions,
        submission: null,
        teamId: '',
        createdAt: serverTimestamp(),
        submittedAt: null,
        updatedAt: serverTimestamp(),
      });
      return { token, expiresAtIso };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `qrRegistrations/${token}`);
    }
  }, [isAdminAccount, qrRegistrations, teams]);

  const cancelQrRegistrationSession = useCallback(async (token: string) => {
    if (!token) return;
    try {
      const qrRef = doc(db, 'qrRegistrations', token);
      const snap = await getDoc(qrRef);
      if (!snap.exists()) return;
      const data = snap.data() as QrRegistrationSession;
      if (data.status === 'open' || data.status === 'submitted') {
        await updateDoc(qrRef, {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      console.warn('Could not cancel QR session:', err);
    }
  }, []);

  const discardQrRegistrationSession = useCallback(
    async (token: string) => {
      if (!token) return;
      try {
        await updateDoc(doc(db, 'qrRegistrations', token), {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
        await writeAuditEntry(
          'manage_team',
          'Admin discarded QR submission',
          `Discarded QR registration token ${token.slice(0, 8)}…`
        );
        showToast('QR submission dismissed', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `qrRegistrations/${token}`);
      }
    },
    [showToast, writeAuditEntry]
  );

  const importQrRegistrationSession = useCallback(
    async (token: string): Promise<string> => {
      if (!token) {
        throw new Error('Invalid QR registration token.');
      }
      if (importingQrTokensRef.current.has(token)) {
        return '';
      }
      importingQrTokensRef.current.add(token);
      try {
        const qrRef = doc(db, 'qrRegistrations', token);
        let snap;
        try {
          snap = await getDocFromServer(qrRef);
        } catch {
          snap = await getDoc(qrRef);
        }
        if (!snap.exists()) {
          throw new Error('QR registration session no longer exists.');
        }
        const session = snap.data() as QrRegistrationSession;
        if (session.status === 'imported' && session.teamId) {
          return session.teamId;
        }
        if (session.status !== 'submitted' || !session.submission) {
          throw new Error('QR registration has not been submitted yet.');
        }

        const sub = session.submission;
        const generatedId = await registerTeam(
          {
            name: sub.teamName,
            collegeName: sub.collegeName,
            departmentName: sub.departmentName,
            applicationType: 'on_spot',
            members: sub.memberContacts.map((c) => c.name),
            memberContacts: sub.memberContacts,
            registrationStatus: 'Registered',
            problemCode: '',
          },
          { silent: true }
        );

        await updateDoc(qrRef, {
          status: 'imported',
          teamId: generatedId,
          updatedAt: serverTimestamp(),
        });

        showToast(
          `On-spot QR registration synced as ${generatedId} — ${sub.teamName}`,
          'success'
        );
        return generatedId;
      } finally {
        importingQrTokensRef.current.delete(token);
      }
    },
    [registerTeam, showToast]
  );

  const createProblemStatement = useCallback(
    async (input: { title: string; domain: string; description: string }) => {
      const counterRef = doc(db, 'counters', 'problemSeq');
      let generatedCode = 'AP-01';
      const activeEmails = activeJudges
        .filter((j) => j.email.trim().length > 0)
        .map((j) => j.email.trim().toLowerCase());

      try {
        await runTransaction(db, async (tx) => {
          const counterSnap = await tx.get(counterRef);
          const nextNum = counterSnap.exists()
            ? (counterSnap.data().nextNumber as number)
            : 1;
          generatedCode = `AP-${String(nextNum).padStart(2, '0')}`;

          tx.set(counterRef, {
            nextNumber: nextNum + 1,
            updatedAt: serverTimestamp(),
          });

          tx.set(doc(db, 'problemStatements', generatedCode), {
            code: generatedCode,
            title: input.title.trim(),
            domain: input.domain.trim() || 'General AI Agents',
            description: input.description.trim(),
            assignedTeamId: '',
            assignedTeamIds: [],
            allowedJudgeEmails: activeEmails,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });

        await writeAuditEntry(
          'manage_problem',
          `Admin created problem ${generatedCode}`,
          `${input.title.trim()} · domain ${input.domain.trim() || 'General AI Agents'}`
        );
        showToast(`Created problem statement ${generatedCode}`, 'success');
        return generatedCode;
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.CREATE,
          `problemStatements/${generatedCode}`
        );
      }
    },
    [activeJudges, showToast, writeAuditEntry]
  );

  const updateProblemStatement = useCallback(
    async (
      code: string,
      updates: { title: string; domain: string; description: string }
    ) => {
      try {
        await updateDoc(doc(db, 'problemStatements', code), {
          title: updates.title.trim(),
          domain: updates.domain.trim() || 'General AI Agents',
          description: updates.description.trim(),
          updatedAt: serverTimestamp(),
        });
        await writeAuditEntry(
          'manage_problem',
          `Admin updated problem ${code}`,
          `${updates.title.trim()} · domain ${updates.domain.trim() || 'General AI Agents'}`
        );
        showToast(`Updated ${code}`, 'success');
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `problemStatements/${code}`
        );
      }
    },
    [showToast, writeAuditEntry]
  );

  const deleteProblemStatement = useCallback(
    async (code: string) => {
      const existingProb = problemStatements.find((p) => p.code === code);
      if (!existingProb) return;

      try {
        const batch = writeBatch(db);
        for (const team of teams) {
          if (team.problemCode === code) {
            batch.update(doc(db, 'teams', team.id), {
              problemCode: '',
              updatedAt: serverTimestamp(),
            });
          }
        }
        batch.delete(doc(db, 'problemStatements', code));
        await batch.commit();
        const clearedTeams = teams.filter((team) => team.problemCode === code);
        await writeAuditEntry(
          'manage_problem',
          `Admin deleted problem ${code}`,
          `${existingProb.title} · cleared from ${clearedTeams.length} team(s)`
        );
        showToast(`Problem statement ${code} deleted`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `problemStatements/${code}`);
      }
    },
    [problemStatements, teams, showToast, writeAuditEntry]
  );

  const assignProblemToTeam = useCallback(
    async (input: {
      teamId: string;
      problemCode: string;
      reason: string;
      confirmReassign?: boolean;
    }) => {
      const actorEmail = (auth.currentUser?.email ?? '').toLowerCase();
      const teamRef = doc(db, 'teams', input.teamId);
      const nextProbRef = input.problemCode
        ? doc(db, 'problemStatements', input.problemCode)
        : null;

      try {
        await runTransaction(db, async (tx) => {
          const teamSnap = await tx.get(teamRef);
          if (!teamSnap.exists()) {
            throw new Error(`Team ${input.teamId} not found.`);
          }
          const teamData = teamSnap.data() as Team;
          const prevCode = teamData.problemCode || '';

          if (prevCode === input.problemCode) return;

          if (nextProbRef) {
            const probSnap = await tx.get(nextProbRef);
            if (!probSnap.exists()) {
              throw new Error(`Problem statement ${input.problemCode} not found.`);
            }
          }

          const prevProbRef = prevCode
            ? doc(db, 'problemStatements', prevCode)
            : null;

          if (prevProbRef) {
            tx.update(prevProbRef, {
              assignedTeamIds: arrayRemove(input.teamId),
              updatedAt: serverTimestamp(),
            });
          }

          if (nextProbRef) {
            // Chits are shared: assigning to another team never unassigns anyone else.
            tx.update(nextProbRef, {
              assignedTeamId: input.teamId,
              assignedTeamIds: arrayUnion(input.teamId),
              updatedAt: serverTimestamp(),
            });
          }

          tx.update(teamRef, {
            problemCode: input.problemCode,
            updatedAt: serverTimestamp(),
          });

          const histId = makeId('alloc');
          tx.set(doc(db, 'allocationHistory', histId), {
            id: histId,
            teamId: input.teamId,
            previousProblemCode: prevCode,
            newProblemCode: input.problemCode,
            actorEmail,
            reason: input.reason.trim() || 'Physical chit draw allocation',
            createdAt: serverTimestamp(),
          });
        });

        await writeAuditEntry(
          'assign_problem',
          `Admin changed chit for ${input.teamId}`,
          `New chit: ${input.problemCode || 'unassigned'} · ${input.reason.trim() || 'Physical chit draw allocation'}`
        );
        showToast(
          input.problemCode
            ? `Assigned ${input.problemCode} to ${input.teamId}`
            : `Cleared problem assignment for ${input.teamId}`,
          'success'
        );
      } catch (err) {
        if (
          err instanceof Error &&
          (err.message.startsWith('DUPLICATE_ASSIGNMENT:') ||
            err.message.startsWith('REASSIGN_CONFIRM_REQUIRED:'))
        ) {
          throw err;
        }
        handleFirestoreError(err, OperationType.UPDATE, `teams/${input.teamId}`);
      }
    },
    [showToast, writeAuditEntry]
  );

  const updateJudgeAccount = useCallback(
    async (
      judgeId: JudgeId,
      updates: {
        name: string;
        shortName: string;
        role: string;
        username: string;
        active: boolean;
        newPassword?: string;
        previousPassword?: string;
      }
    ) => {
      const existingJudge = judges.find((j) => j.id === judgeId);
      const cleanUsername = updates.username
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, '');
      const normalizedEmail = cleanUsername
        ? judgeUsernameToEmail(cleanUsername)
        : (existingJudge?.email ?? '').toLowerCase();

      if (!cleanUsername) {
        showToast('Judge username is required (letters, numbers, ., _, -).', 'warning');
        return;
      }

      let nextUid =
        existingJudge && existingJudge.username === cleanUsername
          ? existingJudge.uid || ''
          : '';

      if (updates.newPassword && updates.newPassword.trim().length > 0) {
        const pwd = updates.newPassword.trim();
        if (pwd.length < 6) {
          showToast('Judge password must be at least 6 characters.', 'warning');
          return;
        }
        const secondaryAuth = getSecondaryAuth();
        try {
          const cred = await createUserWithEmailAndPassword(
            secondaryAuth,
            normalizedEmail,
            pwd
          );
          nextUid = cred.user.uid;
          await signOut(secondaryAuth);
        } catch (err: unknown) {
          const code =
            typeof err === 'object' && err !== null && 'code' in err
              ? String((err as { code?: unknown }).code)
              : '';
          if (code === 'auth/operation-not-allowed') {
            showToast(
              'Enable Email/Password sign-in in Firebase Console -> Authentication -> Sign-in method first.',
              'warning'
            );
            return;
          }
          if (code === 'auth/email-already-in-use') {
            if (updates.previousPassword && updates.previousPassword.trim()) {
              try {
                const signed = await signInWithEmailAndPassword(
                  secondaryAuth,
                  normalizedEmail,
                  updates.previousPassword.trim()
                );
                await updatePassword(signed.user, pwd);
                nextUid = signed.user.uid;
                await signOut(secondaryAuth);
              } catch {
                showToast(
                  'Existing Judge account found, and previous password did not match.',
                  'warning'
                );
                return;
              }
            } else {
              showToast(
                'Login for this username already exists. Enter Current Password to update it, or use a new username.',
                'warning'
              );
              return;
            }
          } else {
            showToast(
              err instanceof Error ? err.message : 'Unable to provision judge login.',
              'warning'
            );
            return;
          }
        }
      }

      const nextJudges = judges.map((j) =>
        j.id === judgeId
          ? {
              ...j,
              name: updates.name.trim() || j.name,
              shortName:
                updates.shortName.trim() || updates.name.trim() || j.shortName,
              role: updates.role.trim(),
              username: cleanUsername,
              email: normalizedEmail,
              uid: nextUid,
              active: updates.active,
              createdBy: (auth.currentUser?.email ?? '').toLowerCase(),
            }
          : j
      );

      const nextActive = nextJudges.filter((j) => j.active);
      if (nextActive.length === 0) {
        showToast('At least one active judge is required.', 'warning');
        return;
      }

      const nextState: EventState = {
        ...eventState,
        activeJudgeEmails: nextActive
          .filter((j) => j.email.length > 0)
          .map((j) => j.email.toLowerCase())
          .slice(0, 3),
      };

      try {
        await setDoc(doc(db, 'judges', judgeId), {
          id: judgeId,
          name: updates.name.trim() || judgeId.toUpperCase(),
          shortName:
            updates.shortName.trim() || updates.name.trim() || judgeId.toUpperCase(),
          role: updates.role.trim(),
          username: cleanUsername,
          email: normalizedEmail,
          uid: nextUid,
          active: updates.active,
          createdBy: (auth.currentUser?.email ?? '').toLowerCase(),
          updatedAt: serverTimestamp(),
        });

        await syncAllTeamAndProblemPermissions(nextState, nextJudges);
        if (!updates.active) {
          try {
            await deleteDoc(doc(db, 'judgePresence', judgeId));
          } catch {
            // Best-effort presence cleanup for turned-off judge
          }
        }
        await writeAuditEntry(
          'manage_judge',
          `Admin updated ${judgeId.toUpperCase()} account`,
          `${updates.name.trim() || judgeId.toUpperCase()} · ${normalizedEmail} · ${updates.active ? 'active' : 'inactive'}${updates.newPassword?.trim() ? ' · credentials provisioned/updated' : ''}`
        );
        showToast(
          updates.newPassword?.trim()
            ? `Saved & provisioned login for ${cleanUsername}`
            : updates.active
            ? `Updated ${updates.name.trim() || judgeId}`
            : `${updates.name.trim() || judgeId} deactivated & removed from active reports`,
          'success'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `judges/${judgeId}`);
      }
    },
    [
      judges,
      eventState,
      syncAllTeamAndProblemPermissions,
      showToast,
      writeAuditEntry,
    ]
  );

  const addAdminUser = useCallback(
    async (input: { uid: string; email: string; displayName: string }) => {
      const uid = input.uid.trim();
      const email = input.email.trim().toLowerCase();
      if (!uid || !email) {
        throw new Error('Firebase UID and verified Google email are required.');
      }
      try {
        await setDoc(doc(db, 'admins', uid), {
          uid,
          email,
          displayName: input.displayName.trim() || email,
          createdAt: serverTimestamp(),
        });
        showToast(`Admin access granted to ${email}`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `admins/${uid}`);
      }
    },
    [showToast]
  );

  const toggleShortlist = useCallback(
    async (teamId: string) => {
      const team = teams.find((t) => t.id === teamId);
      if (!team) return;
      const nextShortlisted = !team.shortlisted;
      const allowed = computeTeamAllowedJudgeEmails(team, judges);
      try {
        await updateDoc(doc(db, 'teams', teamId), {
          shortlisted: nextShortlisted,
          assignedJudgeEmails: allowed,
          updatedAt: serverTimestamp(),
        });
        await writeAuditEntry(
          'shortlist_change',
          `Admin ${nextShortlisted ? 'advanced' : 'removed'} ${teamId}`,
          `Shortlist changed to ${nextShortlisted ? 'advanced to Round 2' : 'not shortlisted'}.`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `teams/${teamId}`);
      }
    },
    [teams, judges, writeAuditEntry]
  );

  const confirmShortlist = useCallback(async () => {
    const shortlistedCount = teams.filter((t) => t.shortlisted).length;
    if (shortlistedCount === 0) {
      showToast('Select at least one team before confirming shortlist.', 'warning');
      return;
    }
    try {
      await updateDoc(doc(db, 'eventState', 'current'), {
        shortlistConfirmed: true,
        updatedAt: serverTimestamp(),
      });
      await writeAuditEntry(
        'confirm_shortlist',
        'Admin confirmed Round 1 shortlist',
        `${shortlistedCount} teams shortlisted for Round 2 AGENTXEC`
      );
      showToast(
        `Shortlist confirmed (${shortlistedCount} teams) — Shortlisted Report ready to download`,
        'success'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'eventState/current');
      return;
    }
  }, [teams, judges, writeAuditEntry, showToast]);

  const startRound1 = useCallback(
    async (durationMinutes?: number) => {
      const duration = durationMinutes ?? publicConfig.round1DurationMinutes ?? 30;
      const endsAt = new Date(Date.now() + duration * 60 * 1000).toISOString();
      const nextState: EventState = { ...eventState, round1Status: 'in_progress' };

      try {
        await syncAllTeamAndProblemPermissions(nextState, judges);
        await updateDoc(doc(db, 'eventConfig', 'public'), {
          round1Status: 'in_progress',
          round1DurationMinutes: duration,
          round1EndsAtIso: endsAt,
          activeRoundCountdownEndsAtIso: endsAt,
          activeCountdownLabel: 'Round 1 · THINK-2-FLOW',
          adminSessionActive: true,
          adminLastHeartbeatAtIso: new Date().toISOString(),
          adminSessionId: adminSessionIdRef.current,
          updatedAt: serverTimestamp(),
        });
        await writeAuditEntry(
          'start_round1',
          `Round 1 started (${duration} mins countdown)`,
          `Open Multi-Judge Round 1 · Active judges: ${activeJudges.length} · Target: ${endsAt}`
        );
        setActiveRoundState('round1');
        showToast(`Round 1 started (${duration} min countdown live)`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'eventState/current');
      }
    },
    [
      eventState,
      publicConfig.round1DurationMinutes,
      judges,
      activeJudges.length,
      syncAllTeamAndProblemPermissions,
      writeAuditEntry,
      showToast,
    ]
  );

  const stopAndResetRound1 = useCallback(
    async (reason?: string) => {
      const nextState: EventState = {
        ...eventState,
        round1Status: 'not_started',
        round2Status: 'not_started',
        finalResultsPublished: false,
        shortlistConfirmed: false,
        manualFinalOrder: [],
      };

      try {
        await syncAllTeamAndProblemPermissions(nextState, judges);
        await updateDoc(doc(db, 'eventConfig', 'public'), {
          round1Status: 'not_started',
          round2Status: 'not_started',
          finalResultsPublished: false,
          activeRoundCountdownEndsAtIso: '',
          activeCountdownLabel: '',
          round1EndsAtIso: '',
          round2EndsAtIso: '',
          publishedStandings: [],
          updatedAt: serverTimestamp(),
        });

        const batch = writeBatch(db);
        let changes = 0;
        for (const t of teams) {
          if (t.shortlisted) {
            batch.update(doc(db, 'teams', t.id), {
              shortlisted: false,
              updatedAt: serverTimestamp(),
            });
            changes++;
          }
        }
        for (const ev of evaluations) {
          batch.delete(doc(db, 'evaluations', ev.id));
          changes++;
        }
        for (const pres of judgePresence) {
          batch.delete(doc(db, 'judgePresence', pres.judgeId));
          changes++;
        }
        if (changes > 0) {
          await batch.commit();
        }

        await writeAuditEntry(
          'stop_reset_round1',
          reason?.trim() || 'Admin stopped and reset Round 1 to initial event state',
          'Round data cleared: scores and shortlist removed, timer cleared, both rounds not_started. Teams, problems, judges and settings preserved.'
        );
        setActiveRoundState('round1');
        showToast('Round 1 stopped. Event reset to initial state.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'eventState/current');
      }
    },
    [
      eventState,
      teams,
      evaluations,
      judgePresence,
      judges,
      syncAllTeamAndProblemPermissions,
      writeAuditEntry,
      showToast,
    ]
  );

  const completeRound1 = useCallback(
    async (overrideReason?: string) => {
      const validation = validateRound1Completion(
        teams,
        activeJudges,
        evaluations
      );
      const isOverride = !validation.valid;
      if (isOverride && (!overrideReason || !overrideReason.trim())) {
        throw new Error(
          `Cannot complete Round 1: ${validation.missing.length} team(s) have no evaluations yet.`
        );
      }

      try {
        await updateDoc(doc(db, 'eventState', 'current'), {
          round1Status: 'completed',
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'eventConfig', 'public'), {
          round1Status: 'completed',
          updatedAt: serverTimestamp(),
        });
        if (judgePresence.length > 0) {
          const presBatch = writeBatch(db);
          let cleared = 0;
          for (const pres of judgePresence) {
            if (pres.active || pres.activeTeamId) {
              presBatch.delete(doc(db, 'judgePresence', pres.judgeId));
              cleared++;
            }
          }
          if (cleared > 0) {
            await presBatch.commit();
          }
        }
        await writeAuditEntry(
          isOverride ? 'override_complete_round1' : 'complete_round1',
          isOverride
            ? overrideReason!.trim()
            : 'All eligible teams evaluated and Round 1 locked',
          `Teams evaluated: ${validation.submittedCount}/${validation.expectedCount} (${validation.totalJudgeSubmissions ?? 0} total judge submissions)`
        );
        showToast(
          'Round 1 completed & locked — Round 1 Master Report ready to download',
          'success'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'eventState/current');
        return;
      }
    },
    [
      teams,
      activeJudges,
      judges,
      evaluations,
      eventState,
      judgePresence,
      writeAuditEntry,
      showToast,
    ]
  );

  const reopenRound1 = useCallback(
    async (reason: string) => {
      if (!reason.trim()) {
        throw new Error('A mandatory reason is required to reopen Round 1.');
      }
      const nextState: EventState = { ...eventState, round1Status: 'in_progress' };
      try {
        await syncAllTeamAndProblemPermissions(nextState, judges);
        await updateDoc(doc(db, 'eventConfig', 'public'), {
          round1Status: 'in_progress',
          updatedAt: serverTimestamp(),
        });
        await writeAuditEntry(
          'reopen_round1',
          reason.trim(),
          'Admin reopened Round 1 THINK-2-FLOW for edits'
        );
        setActiveRoundState('round1');
        showToast('Round 1 reopened (audit logged)', 'warning');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'eventState/current');
      }
    },
    [
      eventState,
      judges,
      syncAllTeamAndProblemPermissions,
      writeAuditEntry,
      showToast,
    ]
  );

  const setRound2ScoringMode = useCallback(
    async (
      mode: Round2ScoringMode,
      exceptionJudgeId: string,
      reason: string
    ) => {
      if (!reason.trim()) {
        throw new Error('A reason is required when changing Round 2 scoring mode.');
      }
      try {
        await updateDoc(doc(db, 'eventState', 'current'), {
          round2ScoringMode: mode,
          round2ExceptionJudgeId: mode === 'single_judge_exception' ? exceptionJudgeId : '',
          updatedAt: serverTimestamp(),
        });
        await writeAuditEntry(
          'set_round2_mode',
          reason.trim(),
          mode === 'single_judge_exception'
            ? `Switched to Single-Judge Exception (${exceptionJudgeId})`
            : 'Restored Multi-Judge Average mode'
        );
        showToast(
          mode === 'single_judge_exception'
            ? 'Round 2 Single-Judge Exception mode enabled'
            : 'Round 2 Multi-Judge mode active',
          'warning'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'eventState/current');
      }
    },
    [writeAuditEntry, showToast]
  );

  const startRound2 = useCallback(
    async (durationMinutes?: number) => {
      const shortlistedCount = teams.filter(
        (t) => t.shortlisted && isTeamEligible(t)
      ).length;
      if (shortlistedCount === 0) {
        showToast('Confirm shortlisted teams before starting Round 2.', 'warning');
        return;
      }

      const duration = durationMinutes ?? publicConfig.round2DurationMinutes ?? 45;
      const endsAt = new Date(Date.now() + duration * 60 * 1000).toISOString();
      const nextState: EventState = {
        ...eventState,
        round2Status: 'in_progress',
        shortlistConfirmed: true,
      };

      try {
        await syncAllTeamAndProblemPermissions(nextState, judges);
        await updateDoc(doc(db, 'eventConfig', 'public'), {
          round2Status: 'in_progress',
          round2DurationMinutes: duration,
          round2EndsAtIso: endsAt,
          activeRoundCountdownEndsAtIso: endsAt,
          activeCountdownLabel: 'Round 2 · AGENTXEC',
          adminSessionActive: true,
          adminLastHeartbeatAtIso: new Date().toISOString(),
          adminSessionId: adminSessionIdRef.current,
          updatedAt: serverTimestamp(),
        });
        await writeAuditEntry(
          'start_round2',
          `Round 2 started (${duration} mins countdown)`,
          `${shortlistedCount} shortlisted teams, scoring mode: ${eventState.round2ScoringMode}, Target: ${endsAt}`
        );
        setActiveRoundState('round2');
        showToast(`Round 2 started (${duration} min countdown live)`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'eventState/current');
      }
    },
    [
      teams,
      eventState,
      publicConfig.round2DurationMinutes,
      judges,
      syncAllTeamAndProblemPermissions,
      writeAuditEntry,
      showToast,
    ]
  );

  const stopAndResetRound2 = useCallback(
    async (reason?: string) => {
      const nextState: EventState = {
        ...eventState,
        round1Status: 'completed',
        round2Status: 'not_started',
        finalResultsPublished: false,
      };

      try {
        await syncAllTeamAndProblemPermissions(nextState, judges);
        await updateDoc(doc(db, 'eventConfig', 'public'), {
          round1Status: 'completed',
          round2Status: 'not_started',
          finalResultsPublished: false,
          activeRoundCountdownEndsAtIso: '',
          activeCountdownLabel: '',
          round2EndsAtIso: '',
          publishedStandings: [],
          updatedAt: serverTimestamp(),
        });

        const staleRound2Evals = evaluations.filter((ev) => ev.round === 'round2');
        const round2Presences = judgePresence.filter((p) => p.round === 'round2' || p.active);
        if (staleRound2Evals.length > 0 || round2Presences.length > 0) {
          const batch = writeBatch(db);
          for (const ev of staleRound2Evals) {
            batch.delete(doc(db, 'evaluations', ev.id));
          }
          for (const pres of round2Presences) {
            batch.delete(doc(db, 'judgePresence', pres.judgeId));
          }
          await batch.commit();
        }

        await writeAuditEntry(
          'stop_reset_round2',
          reason?.trim() || 'Admin stopped Round 2 and returned to Round 1 ending',
          'Round 2 scores cleared, timer cleared, returned to Round 1 Completed state. Round 1 results and shortlist preserved.'
        );
        setActiveRoundState('round1');
        showToast('Round 2 stopped. Returned to Round 1 Completed.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'eventState/current');
      }
    },
    [
      eventState,
      evaluations,
      judgePresence,
      judges,
      syncAllTeamAndProblemPermissions,
      writeAuditEntry,
      showToast,
    ]
  );

  const completeRound2 = useCallback(
    async (overrideOrderIds?: string[]) => {
      const validation = validateRound2Completion(
        teams,
        eventState,
        activeJudges,
        evaluations
      );
      if (!validation.valid) {
        throw new Error(
          `Cannot complete Round 2: ${validation.missing.length} team(s) have no submitted Round 2 evaluations.`
        );
      }
      const nextManualOrder = overrideOrderIds ?? eventState.manualFinalOrder ?? [];
      try {
        await updateDoc(doc(db, 'eventState', 'current'), {
          round2Status: 'completed',
          manualFinalOrder: nextManualOrder,
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'eventConfig', 'public'), {
          round2Status: 'completed',
          updatedAt: serverTimestamp(),
        });
        if (judgePresence.length > 0) {
          const presBatch = writeBatch(db);
          let cleared = 0;
          for (const pres of judgePresence) {
            if (pres.active || pres.activeTeamId) {
              presBatch.delete(doc(db, 'judgePresence', pres.judgeId));
              cleared++;
            }
          }
          if (cleared > 0) {
            await presBatch.commit();
          }
        }
        await writeAuditEntry(
          'complete_round2',
          'All required Round 2 evaluations validated and locked',
          `Teams evaluated: ${validation.submittedCount}/${validation.expectedCount} (${validation.totalJudgeSubmissions ?? 0} total judge marks · ${eventState.round2ScoringMode})`
        );
        showToast(
          'Round 2 completed & locked — Complete Event Archive ready to download',
          'success'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'eventState/current');
        return;
      }
    },
    [
      teams,
      eventState,
      activeJudges,
      judges,
      evaluations,
      judgePresence,
      writeAuditEntry,
      showToast,
    ]
  );

  const reopenRound2 = useCallback(
    async (reason: string) => {
      if (!reason.trim()) {
        throw new Error('A mandatory reason is required to reopen Round 2.');
      }
      const nextState: EventState = { ...eventState, round2Status: 'in_progress' };
      try {
        await syncAllTeamAndProblemPermissions(nextState, judges);
        await updateDoc(doc(db, 'eventConfig', 'public'), {
          round2Status: 'in_progress',
          updatedAt: serverTimestamp(),
        });
        await writeAuditEntry(
          'reopen_round2',
          reason.trim(),
          'Admin reopened Round 2 AGENTXEC for edits'
        );
        setActiveRoundState('round2');
        showToast('Round 2 reopened (audit logged)', 'warning');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'eventState/current');
      }
    },
    [
      eventState,
      judges,
      syncAllTeamAndProblemPermissions,
      writeAuditEntry,
      showToast,
    ]
  );

  const saveManualFinalOrder = useCallback(
    async (orderedTeamIds: string[]) => {
      const cleanOrder = orderedTeamIds.slice(0, 100);
      try {
        await updateDoc(doc(db, 'eventState', 'current'), {
          manualFinalOrder: cleanOrder,
          updatedAt: serverTimestamp(),
        });
        await writeAuditEntry(
          'update_event_config',
          cleanOrder.length > 0
            ? 'Admin updated manual final ranking order'
            : 'Admin reset final ranking to score order',
          cleanOrder.length > 0
            ? `Order: ${cleanOrder.join(' > ')}`
            : 'Cleared manual final order override'
        );
        showToast(
          cleanOrder.length > 0
            ? 'Manual ranking order saved'
            : 'Reset ranking to score order',
          'success'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'eventState/current');
      }
    },
    [writeAuditEntry, showToast]
  );

  const publishFinalResults = useCallback(
    async (overrideOrderIds?: string[]) => {
      if (eventState.round2Status !== 'completed') {
        showToast('Complete Round 2 before publishing final results.', 'warning');
        return;
      }

      const effectiveManualOrder =
        overrideOrderIds ?? eventState.manualFinalOrder ?? [];
      const ranked = sortFinalistsWithManualOrder(
        teams,
        eventState,
        activeJudges,
        evaluations,
        effectiveManualOrder
      );

      const lockedOrderIds = ranked.map((r) => r.team.id);

      const publishedStandings = ranked.map(({ team, summary, rank }) => ({
        rank,
        teamId: team.id,
        teamName: team.name,
        problemCode: team.problemCode,
        round1Score: summary.r1.officialScore ?? 0,
        round2Score: summary.r2.officialScore ?? 0,
        finalScore: summary.combinedScore ?? summary.displaySortScore,
        scoringMode: summary.r2.scoringModeUsed,
      }));

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'eventState', 'current'), {
          finalResultsPublished: true,
          manualFinalOrder:
            effectiveManualOrder.length > 0 ? lockedOrderIds : [],
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'eventConfig', 'public'), {
          finalResultsPublished: true,
          publishedStandings,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        await writeAuditEntry(
          'publish_final_results',
          'Admin published official final standings',
          `${publishedStandings.length} finalist standings published (${eventState.round2ScoringMode}${effectiveManualOrder.length > 0 ? ' · manual rank order locked' : ''})`
        );
        showToast(
          'Final Results published! Winners & Podium Report ready to download',
          'success'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'eventConfig/public');
        return;
      }
    },
    [
      eventState,
      teams,
      activeJudges,
      judges,
      evaluations,
      writeAuditEntry,
      showToast,
    ]
  );

  const upsertEvaluation = useCallback(
    async (params: {
      round: RoundPhase;
      teamId: string;
      judgeId: JudgeId;
      status: 'Draft' | 'Submitted';
      scores: Round1Scores | Round2Scores;
      recommendation: RecommendationOption;
      remarks: string;
    }) => {
      const prefix = params.round === 'round1' ? 'r1' : 'r2';
      const evalId = `${prefix}_${params.teamId}_${params.judgeId}`;
      const evalRef = doc(db, 'evaluations', evalId);
      const total =
        params.round === 'round1'
          ? sumRound1(params.scores as Round1Scores)
          : sumRound2(params.scores as Round2Scores);
      const judgeObj = judges.find((j) => j.id === params.judgeId) ?? matchedJudge;
      const judgeEmail = (
        judgeObj?.email ||
        auth.currentUser?.email ||
        ''
      ).toLowerCase();
      const judgeShortName =
        judgeObj?.shortName ||
        matchedJudge?.shortName ||
        `Judge ${params.judgeId.replace('j', '')}`;
      const viewerJudgeEmails = Array.from(
        new Set([
          ...eventState.activeJudgeEmails.map((e) => e.toLowerCase()),
          judgeEmail,
        ])
      ).slice(0, 3);

      const existingLocal = evaluations.find((e) => e.id === evalId);

      try {
        if (existingLocal) {
          await updateDoc(evalRef, {
            status: params.status,
            scores: params.scores,
            total,
            recommendation: params.recommendation,
            remarks: params.remarks.trim(),
            judgeShortName,
            viewerJudgeEmails,
            updatedAt: serverTimestamp(),
            submittedAt:
              params.status === 'Submitted' ? serverTimestamp() : null,
          });
        } else {
          await setDoc(evalRef, {
            id: evalId,
            round: params.round,
            teamId: params.teamId,
            judgeId: params.judgeId,
            judgeEmail,
            judgeShortName,
            viewerJudgeEmails,
            status: params.status,
            scores: params.scores,
            total,
            recommendation: params.recommendation,
            remarks: params.remarks.trim(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            submittedAt:
              params.status === 'Submitted' ? serverTimestamp() : null,
          });
        }

        showToast(
          params.status === 'Submitted'
            ? `Submitted ${params.round === 'round1' ? 'Round 1' : 'Round 2'} for ${params.teamId}`
            : `Draft saved for ${params.teamId}`,
          params.status === 'Submitted' ? 'success' : 'info'
        );
        await writeAuditEntry(
          params.status === 'Submitted' ? 'submit_evaluation' : 'save_evaluation_draft',
          `${params.round.toUpperCase()} · ${params.teamId} · ${params.judgeId.toUpperCase()}`,
          `${params.status} — total ${total} by ${judgeEmail}`
        );
      } catch (err) {
        handleFirestoreError(
          err,
          existingLocal ? OperationType.UPDATE : OperationType.CREATE,
          `evaluations/${evalId}`
        );
      }
    },
    [judges, matchedJudge, eventState.activeJudgeEmails, evaluations, showToast, writeAuditEntry]
  );

  const saveRound1Draft = useCallback(
    async (
      teamId: string,
      judgeId: JudgeId,
      scores: Round1Scores,
      recommendation: RecommendationOption,
      remarks: string
    ) => {
      await upsertEvaluation({
        round: 'round1',
        teamId,
        judgeId,
        status: 'Draft',
        scores,
        recommendation,
        remarks,
      });
    },
    [upsertEvaluation]
  );

  const submitRound1Evaluation = useCallback(
    async (
      teamId: string,
      judgeId: JudgeId,
      scores: Round1Scores,
      recommendation: RecommendationOption,
      remarks: string
    ) => {
      await upsertEvaluation({
        round: 'round1',
        teamId,
        judgeId,
        status: 'Submitted',
        scores,
        recommendation,
        remarks,
      });
    },
    [upsertEvaluation]
  );

  const reopenOwnRound1Evaluation = useCallback(
    async (teamId: string, judgeId: JudgeId) => {
      const existingLocal = evaluations.find(
        (e) => e.id === `r1_${teamId}_${judgeId}`
      );
      if (!existingLocal) return;
      await upsertEvaluation({
        round: 'round1',
        teamId,
        judgeId,
        status: 'Draft',
        scores: existingLocal.scores as Round1Scores,
        recommendation: existingLocal.recommendation,
        remarks: existingLocal.remarks,
      });
      await writeAuditEntry(
        'reopen_evaluation',
        `Round 1 evaluation reopened · ${teamId} · ${judgeId.toUpperCase()}`,
        'Judge reopened their submitted evaluation for editing.'
      );
    },
    [evaluations, upsertEvaluation, writeAuditEntry]
  );

  const saveRound2Draft = useCallback(
    async (
      teamId: string,
      judgeId: JudgeId,
      scores: Round2Scores,
      remarks: string
    ) => {
      await upsertEvaluation({
        round: 'round2',
        teamId,
        judgeId,
        status: 'Draft',
        scores,
        recommendation: '',
        remarks,
      });
    },
    [upsertEvaluation]
  );

  const submitRound2Evaluation = useCallback(
    async (
      teamId: string,
      judgeId: JudgeId,
      scores: Round2Scores,
      remarks: string
    ) => {
      await upsertEvaluation({
        round: 'round2',
        teamId,
        judgeId,
        status: 'Submitted',
        scores,
        recommendation: '',
        remarks,
      });
    },
    [upsertEvaluation]
  );

  const reopenOwnRound2Evaluation = useCallback(
    async (teamId: string, judgeId: JudgeId) => {
      const existingLocal = evaluations.find(
        (e) => e.id === `r2_${teamId}_${judgeId}`
      );
      if (!existingLocal) return;
      await upsertEvaluation({
        round: 'round2',
        teamId,
        judgeId,
        status: 'Draft',
        scores: existingLocal.scores as Round2Scores,
        recommendation: '',
        remarks: existingLocal.remarks,
      });
      await writeAuditEntry(
        'reopen_evaluation',
        `Round 2 evaluation reopened · ${teamId} · ${judgeId.toUpperCase()}`,
        'Judge reopened their submitted evaluation for editing.'
      );
    },
    [evaluations, upsertEvaluation, writeAuditEntry]
  );

  const importCsvEventTeams = useCallback(
    async (options?: { replacePlaceholderSamples?: boolean }): Promise<number> => {
      if (!isAdminAccount) {
        throw new Error('Only an authorized admin can register CSV event teams.');
      }
      const placeholderTeams = options?.replacePlaceholderSamples
        ? teams.filter((team) =>
            (team.memberContacts?.[0]?.email ?? '').trim().toLowerCase().endsWith('@example.com')
          )
        : [];
      for (const placeholder of placeholderTeams) {
        await deleteTeam(placeholder.id);
      }

      const placeholderIds = new Set(placeholderTeams.map((t) => t.id));
      const remainingTeams = teams.filter((t) => !placeholderIds.has(t.id));
      const existingEmails = new Set(
        remainingTeams
          .map((t) => (t.memberContacts?.[0]?.email ?? '').trim().toLowerCase())
          .filter(Boolean)
      );
      const reservedNumbers = getUsedTeamNumbers(remainingTeams);
      const existingKeys = new Set(
        remainingTeams.map((t) => t.collegeDepartmentKey).filter((k): k is string => Boolean(k))
      );

      let addedCount = 0;
      for (const t of SAMPLE_TEAMS) {
        const primaryEmail = (t.memberContacts?.[0]?.email ?? '').trim().toLowerCase();
        if (primaryEmail && existingEmails.has(primaryEmail)) {
          continue;
        }
        await registerTeam(
          {
            name: t.name,
            collegeName: t.collegeName,
            departmentName: t.departmentName,
            applicationType: t.applicationType,
            members: t.members,
            memberContacts: t.memberContacts,
            registrationStatus: 'Registered',
            problemCode: '',
          },
          { silent: true, reservedNumbers, existingKeys }
        );
        addedCount += 1;
        if (primaryEmail) {
          existingEmails.add(primaryEmail);
        }
      }

      if (addedCount > 0) {
        showToast(
          `Registered ${addedCount} CSV team(s) with default details (Madras Christian College excluded)`,
          'success'
        );
      } else {
        showToast('All 8 CSV event teams are already registered', 'info');
      }
      return addedCount;
    },
    [deleteTeam, isAdminAccount, registerTeam, showToast, teams]
  );

  const seedSampleEventData = useCallback(async () => {
    for (const p of SAMPLE_PROBLEMS) {
      await createProblemStatement(p);
    }
    const addedCount = await importCsvEventTeams({ replacePlaceholderSamples: false });
    showToast(
      `Loaded ${addedCount} CSV team(s) and sample problem statements`,
      'success'
    );
  }, [createProblemStatement, importCsvEventTeams, showToast]);

  const value = useMemo<EvaluationContextValue>(
    () => ({
      firebaseUser,
      authLoading,
      authRole,
      isAdminAccount,
      matchedJudge,
      adminOnline,
      activeWorkspaceRole,
      setWorkspaceRoleOverride,
      loginError,
      clearLoginError,
      signInWithGoogle,
      signInJudgeWithCredentials,
      signOutAccount,
      activeView,
      activeRound,
      setActiveRound,
      selectedTeamId,
      selectedAgentXecTeamId,
      setSelectedAgentXecTeamId,
      navigate,
      publicConfig,
      publicTeams,
      publicTeamsLoading,
      publicTeamsError,
      eventState,
      teams,
      problemStatements,
      allocationHistory,
      judges,
      activeJudges,
      judgePresence,
      evaluations,
      auditLogs,
      admins,
      qrRegistrations,
      dataReady,
      setActiveEvaluationPresence,
      updatePublicEventConfig,
      setRoundDuration,
      registerTeam,
      updateTeamDetails,
      reviewTeamRegistration,
      deleteTeam,
      nextTeamId,
      teamIdGaps,
      canCompactTeamIds,
      resequenceTeamIds,
      createQrRegistrationSession,
      cancelQrRegistrationSession,
      importQrRegistrationSession,
      discardQrRegistrationSession,
      createProblemStatement,
      updateProblemStatement,
      deleteProblemStatement,
      assignProblemToTeam,
      updateJudgeAccount,
      addAdminUser,
      toggleShortlist,
      confirmShortlist,
      startRound1,
      stopAndResetRound1,
      completeRound1,
      reopenRound1,
      setRound2ScoringMode,
      startRound2,
      stopAndResetRound2,
      completeRound2,
      reopenRound2,
      saveManualFinalOrder,
      publishFinalResults,
      saveRound1Draft,
      submitRound1Evaluation,
      reopenOwnRound1Evaluation,
      saveRound2Draft,
      submitRound2Evaluation,
      reopenOwnRound2Evaluation,
      seedSampleEventData,
      importCsvEventTeams,
      toast,
      dismissToast,
      showToast,
    }),
    [
      firebaseUser,
      authLoading,
      authRole,
      isAdminAccount,
      matchedJudge,
      adminOnline,
      activeWorkspaceRole,
      loginError,
      clearLoginError,
      signInWithGoogle,
      signInJudgeWithCredentials,
      signOutAccount,
      activeView,
      activeRound,
      setActiveRound,
      selectedTeamId,
      selectedAgentXecTeamId,
      navigate,
      publicConfig,
      publicTeams,
      publicTeamsLoading,
      publicTeamsError,
      eventState,
      teams,
      problemStatements,
      allocationHistory,
      judges,
      activeJudges,
      judgePresence,
      evaluations,
      auditLogs,
      admins,
      qrRegistrations,
      dataReady,
      setActiveEvaluationPresence,
      updatePublicEventConfig,
      setRoundDuration,
      registerTeam,
      updateTeamDetails,
      reviewTeamRegistration,
      deleteTeam,
      nextTeamId,
      teamIdGaps,
      canCompactTeamIds,
      resequenceTeamIds,
      createQrRegistrationSession,
      cancelQrRegistrationSession,
      importQrRegistrationSession,
      discardQrRegistrationSession,
      createProblemStatement,
      updateProblemStatement,
      deleteProblemStatement,
      assignProblemToTeam,
      updateJudgeAccount,
      addAdminUser,
      toggleShortlist,
      confirmShortlist,
      startRound1,
      stopAndResetRound1,
      completeRound1,
      reopenRound1,
      setRound2ScoringMode,
      startRound2,
      stopAndResetRound2,
      completeRound2,
      reopenRound2,
      saveManualFinalOrder,
      publishFinalResults,
      seedSampleEventData,
      importCsvEventTeams,
      saveRound1Draft,
      submitRound1Evaluation,
      reopenOwnRound1Evaluation,
      saveRound2Draft,
      submitRound2Evaluation,
      reopenOwnRound2Evaluation,
      toast,
      dismissToast,
      showToast,
    ]
  );

  // Unused empty imports kept out of lint warnings
  void EMPTY_R1_SCORES;
  void EMPTY_R2_SCORES;

  return (
    <EvaluationContext.Provider value={value}>
      {children}
    </EvaluationContext.Provider>
  );
}

export function useEvaluation() {
  const ctx = useContext(EvaluationContext);
  if (!ctx) {
    throw new Error('useEvaluation must be used inside EvaluationProvider');
  }
  return ctx;
}
