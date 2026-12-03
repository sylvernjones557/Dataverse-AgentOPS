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
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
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
  DEFAULT_PARTITIONS,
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
  Partition,
  PartitionMode,
  ProblemStatement,
  PublicTeamCard,
  RecommendationOption,
  RegistrationStatus,
  Round1Scores,
  Round2Scores,
  Round2ScoringMode,
  RoundPhase,
  Team,
  TeamReviewStatus,
  ViewId,
} from '../types/evaluation';
import { collegeDepartmentKey, isTeamEligible } from '../utils/teamEligibility';
import {
  compareTeamIds,
  getTeamFinalSummary,
  getTeamInitials,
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
  partitions: Partition[];
  evaluations: EvaluationRecord[];
  auditLogs: AuditLogEntry[];
  admins: AdminUser[];
  dataReady: boolean;

  // Admin actions
  updatePublicEventConfig: (updates: Partial<EventPublicConfig>) => Promise<void>;
  setRoundDuration: (round: 'round1' | 'round2', minutes: number) => Promise<void>;
  registerTeam: (input: {
    name: string;
    collegeName: string;
    departmentName: string;
    applicationType: ApplicationType;
    members: string[];
    registrationStatus: RegistrationStatus;
    problemCode?: string;
  }) => Promise<string>;
  updateTeamDetails: (
    teamId: string,
    updates: {
      name: string;
      collegeName: string;
      departmentName: string;
      applicationType: ApplicationType;
      members: string[];
      registrationStatus: RegistrationStatus;
      problemCode?: string;
    }
  ) => Promise<void>;
  deleteTeam: (teamId: string) => Promise<void>;
  reviewTeamRegistration: (teamId: string, decision: 'approved' | 'rejected') => Promise<void>;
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
    judgeId: 'j1' | 'j2',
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
  configureRound1AndPartitions: (input: {
    partitionMode: PartitionMode;
    partitionCount: number;
    partitionJudgeMap: Record<'p1' | 'p2', string>;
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
  completeRound2: () => Promise<void>;
  reopenRound2: (reason: string) => Promise<void>;
  publishFinalResults: () => Promise<void>;
  seedSampleEventData: () => Promise<void>;

  // Judge evaluation actions
  saveRound1Draft: (
    teamId: string,
    judgeId: 'j1' | 'j2',
    scores: Round1Scores,
    recommendation: RecommendationOption,
    remarks: string
  ) => Promise<void>;
  submitRound1Evaluation: (
    teamId: string,
    judgeId: 'j1' | 'j2',
    scores: Round1Scores,
    recommendation: RecommendationOption,
    remarks: string
  ) => Promise<void>;
  reopenOwnRound1Evaluation: (teamId: string, judgeId: 'j1' | 'j2') => Promise<void>;
  saveRound2Draft: (
    teamId: string,
    judgeId: 'j1' | 'j2',
    scores: Round2Scores,
    remarks: string
  ) => Promise<void>;
  submitRound2Evaluation: (
    teamId: string,
    judgeId: 'j1' | 'j2',
    scores: Round2Scores,
    remarks: string
  ) => Promise<void>;
  reopenOwnRound2Evaluation: (teamId: string, judgeId: 'j1' | 'j2') => Promise<void>;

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

function computeTeamAllowedJudgeEmails(
  team: Pick<Team, 'registrationStatus' | 'partitionId' | 'shortlisted' | 'reviewStatus'>,
  eventState: EventState,
  judges: Judge[],
  partitions: Partition[]
): string[] {
  if (!isTeamEligible(team as Pick<Team, 'registrationStatus' | 'reviewStatus'>)) return [];
  const active = judges.filter((j) => j.active && j.email.trim().length > 0);
  const activeEmails = active.map((j) => j.email.trim().toLowerCase());

  if (
    (eventState.round2Status === 'in_progress' ||
      eventState.round2Status === 'completed') &&
    team.shortlisted
  ) {
    return activeEmails;
  }

  if (eventState.partitionMode === 'enabled') {
    const part = partitions.find((p) => p.id === team.partitionId);
    if (part && part.judgeId) {
      const assigned = active.find((j) => j.id === part.judgeId);
      if (assigned) return [assigned.email.trim().toLowerCase()];
    }
    return activeEmails.length > 0 ? [activeEmails[0]] : [];
  }

  return activeEmails;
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
  const [partitions, setPartitions] = useState<Partition[]>(DEFAULT_PARTITIONS);
  const [evaluations, setEvaluations] = useState<EvaluationRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [dataReady, setDataReady] = useState(false);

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
    if (!pubSnap.exists()) {
      batch.set(pubRef, {
        ...DEFAULT_PUBLIC_CONFIG,
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;
    }

    const stateRef = doc(db, 'eventState', 'current');
    const stateSnap = await getDoc(stateRef);
    if (!stateSnap.exists()) {
      batch.set(stateRef, {
        ...DEFAULT_EVENT_STATE,
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;
    }

    for (const j of DEFAULT_JUDGES) {
      const jRef = doc(db, 'judges', j.id);
      const jSnap = await getDoc(jRef);
      if (!jSnap.exists()) {
        batch.set(jRef, { ...j, updatedAt: serverTimestamp() });
        hasWrites = true;
      } else {
        const existing = jSnap.data() as Partial<Judge>;
        if (existing.username === undefined || existing.uid === undefined) {
          batch.set(jRef, {
            id: j.id,
            name: existing.name || j.name,
            shortName: existing.shortName || j.shortName,
            role: existing.role || j.role,
            username: existing.username ?? j.username,
            email: existing.email || j.email,
            uid: existing.uid ?? '',
            active: existing.active ?? true,
            updatedAt: serverTimestamp(),
          });
          hasWrites = true;
        }
      }
    }

    for (const p of DEFAULT_PARTITIONS) {
      const pRef = doc(db, 'partitions', p.id);
      const pSnap = await getDoc(pRef);
      if (!pSnap.exists()) {
        batch.set(pRef, { ...p, updatedAt: serverTimestamp() });
        hasWrites = true;
      }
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
      },
      (err) => {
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

      setIsAdminAccount(adminVerified);
      setMatchedJudge(judgeRecord);

      if (intendedLoginRole === 'judge') {
        if (judgeRecord && judgeRecord.active) {
          setWorkspaceRoleOverride('judge');
          setActiveView('teams');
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
          setActiveView('teams');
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
  }, [bootstrapAdminDatabase, intendedLoginRole]);

  // Authenticated Firestore listeners
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.email) {
      return;
    }
    if (!isAdminAccount && (!matchedJudge || !matchedJudge.active)) {
      return;
    }

    const emailLower = firebaseUser.email.toLowerCase();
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
          collection(db, 'partitions'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as Partition)
              .sort((a, b) => a.id.localeCompare(b.id));
            if (list.length > 0) setPartitions(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'partitions')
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
    } else if (matchedJudge) {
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
            if (list.length > 0) setJudges(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'judges')
        )
      );
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'partitions'),
            where('judgeEmail', '==', emailLower)
          ),
          (snap) => {
            setPartitions(snap.docs.map((d) => d.data() as Partition));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'partitions')
        )
      );
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'evaluations'),
            where('judgeEmail', '==', emailLower)
          ),
          (snap) => {
            setEvaluations(snap.docs.map((d) => d.data() as EvaluationRecord));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'evaluations')
        )
      );
    }

    return () => {
      for (const u of unsubs) u();
    };
  }, [firebaseUser, isAdminAccount, matchedJudge]);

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

  const signInWithGoogle = useCallback(async (intendedRole: 'admin' | 'judge') => {
    setLoginError(null);
    setIntendedLoginRole(intendedRole);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setIntendedLoginRole(null);
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setLoginError(msg);
    }
  }, []);

  const signInJudgeWithCredentials = useCallback(
    async (username: string, password: string) => {
      setLoginError(null);
      const authEmail = judgeUsernameToEmail(username);
      if (!authEmail || !password) {
        throw new Error('Enter both username and password.');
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
    []
  );

  const signOutAccount = useCallback(async () => {
    const user = auth.currentUser;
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
    setAuditLogs([]);
    setAllocationHistory([]);
    setProblemStatements([]);
    setActiveView('overview');
  }, []);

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
      nextPartitions: Partition[],
      nextTeams?: Team[],
      nextProblems?: ProblemStatement[]
    ) => {
      const batch = writeBatch(db);
      const activeEmails = nextJudges
        .filter((j) => j.active && j.email.trim().length > 0)
        .map((j) => j.email.trim().toLowerCase());

      const teamList = nextTeams ?? teams;
      for (const team of teamList) {
        const allowed = computeTeamAllowedJudgeEmails(
          team,
          nextState,
          nextJudges,
          nextPartitions
        );
        batch.update(doc(db, 'teams', team.id), {
          partitionId: team.partitionId,
          assignedJudgeEmails: allowed,
          updatedAt: serverTimestamp(),
        });
      }

      const probList = nextProblems ?? problemStatements;
      for (const prob of probList) {
        batch.update(doc(db, 'problemStatements', prob.code), {
          allowedJudgeEmails: activeEmails,
          updatedAt: serverTimestamp(),
        });
      }

      batch.update(doc(db, 'eventState', 'current'), {
        ...nextState,
        activeJudgeEmails: activeEmails,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
    },
    [teams, problemStatements]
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
    [publicConfig, showToast, writeAuditEntry]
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
      registrationStatus: RegistrationStatus;
      problemCode?: string;
    }): Promise<string> => {
      const cleanName = input.name.trim().slice(0, 100);
      const cleanCollege = input.collegeName.trim().slice(0, 160);
      const cleanDepartment = input.departmentName.trim().slice(0, 120);
      const cleanMembers = input.members.map((m) => m.trim()).filter(Boolean).slice(0, 3);
      const cleanProblemCode = (input.problemCode || '').trim();
      if (!cleanName || !cleanCollege || !cleanDepartment || cleanMembers.length === 0) {
        throw new Error(
          'Team name, college name, department name, and 1 to 3 student names are required.'
        );
      }
      const duplicateKey = collegeDepartmentKey(cleanCollege, cleanDepartment);
      const isDuplicateCollegeDepartment = teams.some(
        (team) => team.collegeDepartmentKey === duplicateKey
      );
      const reviewStatus: TeamReviewStatus = isDuplicateCollegeDepartment ? 'pending' : 'approved';
      const applicationType: ApplicationType = input.applicationType === 'on_spot' ? 'on_spot' : 'online';

      const counterRef = doc(db, 'counters', 'teamSeq');
      let generatedId = 'AG-01';

      try {
        await runTransaction(db, async (tx) => {
          const counterSnap = await tx.get(counterRef);
          const nextNum = counterSnap.exists()
            ? (counterSnap.data().nextNumber as number)
            : 1;
          generatedId = `AG-${String(nextNum).padStart(2, '0')}`;

          // Read before any write — Firestore transactions reject reads after writes.
          let problemExists = false;
          if (cleanProblemCode) {
            const probSnap = await tx.get(doc(db, 'problemStatements', cleanProblemCode));
            problemExists = probSnap.exists();
          }

          const targetPartition =
            eventState.partitionMode === 'enabled' && eventState.partitionCount === 2
              ? nextNum % 2 === 1
                ? 'p1'
                : 'p2'
              : 'p1';

          const allowedEmails = computeTeamAllowedJudgeEmails(
            {
              registrationStatus: input.registrationStatus,
              partitionId: targetPartition,
              shortlisted: false,
              reviewStatus,
            },
            eventState,
            judges,
            partitions
          );

          tx.set(counterRef, {
            nextNumber: nextNum + 1,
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
            registrationStatus: input.registrationStatus,
            problemCode: cleanProblemCode,
            partitionId: targetPartition,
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

        await writeAuditEntry(
          'manage_team',
          `Admin registered ${generatedId}`,
          `${cleanName} · ${cleanCollege} · ${cleanDepartment} · ${applicationType} · ${reviewStatus} · ${cleanMembers.length} member(s) · problem ${cleanProblemCode || 'unassigned'}`
        );
        showToast(
          isDuplicateCollegeDepartment
            ? `Registered ${generatedId} — ${input.name.trim()} (Review Needed: same college + department)`
            : `Registered ${generatedId} — ${input.name.trim()}`,
          isDuplicateCollegeDepartment ? 'warning' : 'success'
        );
        return generatedId;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `teams/${generatedId}`);
      }
    },
    [eventState, judges, partitions, teams, showToast, writeAuditEntry]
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
        registrationStatus: RegistrationStatus;
        problemCode?: string;
      }
    ) => {
      const existingTeam = teams.find((t) => t.id === teamId);
      if (!existingTeam) return;
      const cleanName = updates.name.trim().slice(0, 100);
      const cleanCollege = updates.collegeName.trim().slice(0, 160);
      const cleanDepartment = updates.departmentName.trim().slice(0, 120);
      const cleanMembers = updates.members
        .map((m) => m.trim())
        .filter(Boolean)
        .slice(0, 3);
      if (!cleanName || !cleanCollege || !cleanDepartment || cleanMembers.length === 0) {
        throw new Error(
          'Team name, college name, department name, and 1 to 3 student names are required.'
        );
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
          partitionId: existingTeam.partitionId,
          shortlisted: existingTeam.shortlisted,
          reviewStatus,
        },
        eventState,
        judges,
        partitions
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
    [teams, eventState, judges, partitions, showToast, writeAuditEntry]
  );

  const reviewTeamRegistration = useCallback(
    async (teamId: string, decision: 'approved' | 'rejected') => {
      const team = teams.find((t) => t.id === teamId);
      if (!team) return;
      const nextAllowed = computeTeamAllowedJudgeEmails(
        { ...team, reviewStatus: decision },
        eventState,
        judges,
        partitions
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
    [teams, eventState, judges, partitions, showToast, writeAuditEntry]
  );

  const deleteTeam = useCallback(
    async (teamId: string) => {
      const existingTeam = teams.find((t) => t.id === teamId);
      if (!existingTeam) return;

      try {
        const batch = writeBatch(db);
        if (existingTeam.problemCode) {
          batch.update(doc(db, 'problemStatements', existingTeam.problemCode), {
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

        await batch.commit();
        await writeAuditEntry(
          'manage_team',
          `Admin deleted ${teamId}`,
          `${existingTeam.name} · deleted ${teamEvals.length} evaluation record(s) · freed ${existingTeam.problemCode || 'no chit'}`
        );
        showToast(`Team ${teamId} (${existingTeam.name}) deleted`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `teams/${teamId}`);
      }
    },
    [teams, evaluations, showToast, writeAuditEntry]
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
      judgeId: 'j1' | 'j2',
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

      const nextPartitions = partitions.map((p) => {
        if (p.judgeId === judgeId) {
          if (!updates.active) {
            const fallback = nextActive[0];
            return { ...p, judgeId: fallback.id, judgeEmail: fallback.email };
          }
          return { ...p, judgeEmail: normalizedEmail };
        }
        return p;
      });

      const nextPartitionCount =
        nextActive.length === 1 ? 1 : eventState.partitionCount;

      const nextState: EventState = {
        ...eventState,
        partitionCount: nextPartitionCount,
        activeJudgeEmails: nextActive
          .filter((j) => j.email.length > 0)
          .map((j) => j.email),
      };

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'judges', judgeId), {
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

        for (const p of nextPartitions) {
          batch.set(doc(db, 'partitions', p.id), {
            id: p.id,
            name: p.name,
            judgeId: p.judgeId,
            judgeEmail: p.judgeEmail,
            updatedAt: serverTimestamp(),
          });
        }

        await batch.commit();
        await syncAllTeamAndProblemPermissions(
          nextState,
          nextJudges,
          nextPartitions
        );
        await writeAuditEntry(
          'manage_judge',
          `Admin updated ${judgeId.toUpperCase()} account`,
          `${updates.name.trim() || judgeId.toUpperCase()} · ${normalizedEmail} · ${updates.active ? 'active' : 'inactive'}${updates.newPassword?.trim() ? ' · credentials provisioned/updated' : ''}`
        );
        showToast(
          updates.newPassword?.trim()
            ? `Saved & provisioned login for ${cleanUsername}`
            : `Updated ${updates.name.trim() || judgeId}`,
          'success'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `judges/${judgeId}`);
      }
    },
    [
      judges,
      partitions,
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

  const configureRound1AndPartitions = useCallback(
    async (input: {
      partitionMode: PartitionMode;
      partitionCount: number;
      partitionJudgeMap: Record<'p1' | 'p2', string>;
    }) => {
      const activeList = judges.filter((j) => j.active);
      const clampedCount =
        input.partitionMode === 'disabled'
          ? 1
          : activeList.length <= 1
          ? 1
          : Math.min(2, Math.max(1, input.partitionCount));

      const nextPartitions: Partition[] = (['p1', 'p2'] as const).map((pid, idx) => {
        const chosenJudgeId = input.partitionJudgeMap[pid] || activeList[idx % activeList.length]?.id || 'j1';
        const validJudge =
          activeList.find((j) => j.id === chosenJudgeId) ?? activeList[0];
        return {
          id: pid,
          name: `Partition ${idx + 1}`,
          judgeId: validJudge?.id ?? 'j1',
          judgeEmail: validJudge?.email ?? '',
        };
      });

      const activeTeams = [...teams]
        .filter(isTeamEligible)
        .sort((a, b) => compareTeamIds(a.id, b.id));

      const chunkSize = Math.ceil(activeTeams.length / clampedCount);
      const updatedTeams = teams.map((team) => {
        if (team.registrationStatus === 'Withdrawn') {
          return { ...team, partitionId: '', assignedJudgeEmails: [] };
        }
        const idx = activeTeams.findIndex((t) => t.id === team.id);
        const partIdx =
          input.partitionMode === 'disabled' || clampedCount === 1
            ? 0
            : Math.min(clampedCount - 1, Math.floor(idx / Math.max(1, chunkSize)));
        const partitionId = partIdx === 0 ? 'p1' : 'p2';
        return { ...team, partitionId };
      });

      const nextState: EventState = {
        ...eventState,
        partitionMode: input.partitionMode,
        partitionCount: clampedCount,
      };

      try {
        const batch = writeBatch(db);
        for (const p of nextPartitions) {
          batch.set(doc(db, 'partitions', p.id), {
            id: p.id,
            name: p.name,
            judgeId: p.judgeId,
            judgeEmail: p.judgeEmail,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        await syncAllTeamAndProblemPermissions(
          nextState,
          judges,
          nextPartitions,
          updatedTeams
        );
        showToast(
          input.partitionMode === 'enabled'
            ? `Distributed ${activeTeams.length} teams across ${clampedCount} partition${clampedCount > 1 ? 's' : ''}`
            : 'Unified Mode active — all active judges evaluate every team',
          'success'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'eventState/current');
      }
    },
    [judges, teams, eventState, syncAllTeamAndProblemPermissions, showToast]
  );

  const toggleShortlist = useCallback(
    async (teamId: string) => {
      const team = teams.find((t) => t.id === teamId);
      if (!team) return;
      const nextShortlisted = !team.shortlisted;
      const updatedTeam = { ...team, shortlisted: nextShortlisted };
      const allowed = computeTeamAllowedJudgeEmails(
        updatedTeam,
        eventState,
        judges,
        partitions
      );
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
    [teams, eventState, judges, partitions, writeAuditEntry]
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
        `Shortlist confirmed (${shortlistedCount} teams)`,
        'success'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'eventState/current');
    }
  }, [teams, writeAuditEntry, showToast]);

  const startRound1 = useCallback(
    async (durationMinutes?: number) => {
      const duration = durationMinutes ?? publicConfig.round1DurationMinutes ?? 30;
      const endsAt = new Date(Date.now() + duration * 60 * 1000).toISOString();
      const nextState: EventState = { ...eventState, round1Status: 'in_progress' };

      try {
        await syncAllTeamAndProblemPermissions(nextState, judges, partitions);
        await updateDoc(doc(db, 'eventConfig', 'public'), {
          round1Status: 'in_progress',
          round1DurationMinutes: duration,
          round1EndsAtIso: endsAt,
          activeRoundCountdownEndsAtIso: endsAt,
          activeCountdownLabel: 'Round 1 · THINK-2-FLOW',
          updatedAt: serverTimestamp(),
        });
        await writeAuditEntry(
          'start_round1',
          `Round 1 started (${duration} mins countdown)`,
          `Mode: ${eventState.partitionMode}, Active judges: ${activeJudges.length}, Target: ${endsAt}`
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
      partitions,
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
      };

      try {
        await syncAllTeamAndProblemPermissions(nextState, judges, partitions);
        await updateDoc(doc(db, 'eventState', 'current'), {
          round1Status: 'not_started',
          round2Status: 'not_started',
          finalResultsPublished: false,
          shortlistConfirmed: false,
          updatedAt: serverTimestamp(),
        });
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
      judges,
      partitions,
      syncAllTeamAndProblemPermissions,
      writeAuditEntry,
      showToast,
    ]
  );

  const completeRound1 = useCallback(
    async (overrideReason?: string) => {
      const validation = validateRound1Completion(
        teams,
        eventState,
        activeJudges,
        partitions,
        evaluations
      );
      const isOverride = !validation.valid;
      if (isOverride && (!overrideReason || !overrideReason.trim())) {
        throw new Error(
          `Cannot complete Round 1: ${validation.missing.length} required evaluation(s) missing.`
        );
      }

      const nextState: EventState = { ...eventState, round1Status: 'completed' };
      try {
        await updateDoc(doc(db, 'eventState', 'current'), {
          round1Status: 'completed',
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'eventConfig', 'public'), {
          round1Status: 'completed',
          updatedAt: serverTimestamp(),
        });
        await writeAuditEntry(
          isOverride ? 'override_complete_round1' : 'complete_round1',
          isOverride
            ? overrideReason!.trim()
            : 'All required Round 1 evaluations validated and locked',
          `Submitted: ${validation.submittedCount}/${validation.expectedCount}`
        );
        void nextState;
        showToast('Round 1 completed & locked for editing', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'eventState/current');
      }
    },
    [
      teams,
      eventState,
      activeJudges,
      partitions,
      evaluations,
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
        await syncAllTeamAndProblemPermissions(nextState, judges, partitions);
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
      partitions,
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
            : 'Restored Normal Two-Judge Average mode'
        );
        showToast(
          mode === 'single_judge_exception'
            ? 'Round 2 Single-Judge Exception mode enabled'
            : 'Round 2 Normal Two-Judge mode active',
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
        await syncAllTeamAndProblemPermissions(nextState, judges, partitions);
        await updateDoc(doc(db, 'eventConfig', 'public'), {
          round2Status: 'in_progress',
          round2DurationMinutes: duration,
          round2EndsAtIso: endsAt,
          activeRoundCountdownEndsAtIso: endsAt,
          activeCountdownLabel: 'Round 2 · AGENTXEC',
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
      partitions,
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
        await syncAllTeamAndProblemPermissions(nextState, judges, partitions);
        await updateDoc(doc(db, 'eventState', 'current'), {
          round1Status: 'completed',
          round2Status: 'not_started',
          finalResultsPublished: false,
          updatedAt: serverTimestamp(),
        });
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
        if (staleRound2Evals.length > 0) {
          const batch = writeBatch(db);
          for (const ev of staleRound2Evals) {
            batch.delete(doc(db, 'evaluations', ev.id));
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
      judges,
      partitions,
      syncAllTeamAndProblemPermissions,
      writeAuditEntry,
      showToast,
    ]
  );

  const completeRound2 = useCallback(async () => {
    const validation = validateRound2Completion(
      teams,
      eventState,
      activeJudges,
      evaluations
    );
    if (!validation.valid) {
      throw new Error(
        `Cannot complete Round 2: ${validation.missing.length} required evaluation(s) missing.`
      );
    }
    try {
      await updateDoc(doc(db, 'eventState', 'current'), {
        round2Status: 'completed',
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'eventConfig', 'public'), {
        round2Status: 'completed',
        updatedAt: serverTimestamp(),
      });
      await writeAuditEntry(
        'complete_round2',
        'All required Round 2 evaluations validated and locked',
        `Submitted: ${validation.submittedCount}/${validation.expectedCount} (${eventState.round2ScoringMode})`
      );
      showToast('Round 2 completed & locked', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'eventState/current');
    }
  }, [teams, eventState, activeJudges, evaluations, writeAuditEntry, showToast]);

  const reopenRound2 = useCallback(
    async (reason: string) => {
      if (!reason.trim()) {
        throw new Error('A mandatory reason is required to reopen Round 2.');
      }
      const nextState: EventState = { ...eventState, round2Status: 'in_progress' };
      try {
        await syncAllTeamAndProblemPermissions(nextState, judges, partitions);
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
      partitions,
      syncAllTeamAndProblemPermissions,
      writeAuditEntry,
      showToast,
    ]
  );

  const publishFinalResults = useCallback(async () => {
    if (eventState.round2Status !== 'completed') {
      showToast('Complete Round 2 before publishing final results.', 'warning');
      return;
    }

    const shortlisted = teams.filter(
      (t) => t.shortlisted && isTeamEligible(t)
    );
    const ranked = shortlisted
      .map((team) => {
        const summary = getTeamFinalSummary(
          team,
          eventState,
          activeJudges,
          partitions,
          evaluations
        );
        return { team, summary };
      })
      .sort((a, b) => {
        const diff = b.summary.displaySortScore - a.summary.displaySortScore;
        if (diff !== 0) return diff;
        return compareTeamIds(a.team.id, b.team.id);
      });

    const publishedStandings = ranked.map(({ team, summary }, index) => ({
      rank: index + 1,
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
        `${publishedStandings.length} finalist standings published (${eventState.round2ScoringMode})`
      );
      showToast('Final Results published to public landing page', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'eventConfig/public');
    }
  }, [
    eventState,
    teams,
    activeJudges,
    partitions,
    evaluations,
    writeAuditEntry,
    showToast,
  ]);

  const upsertEvaluation = useCallback(
    async (params: {
      round: RoundPhase;
      teamId: string;
      judgeId: 'j1' | 'j2';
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

      const existingLocal = evaluations.find((e) => e.id === evalId);

      try {
        if (existingLocal) {
          await updateDoc(evalRef, {
            status: params.status,
            scores: params.scores,
            total,
            recommendation: params.recommendation,
            remarks: params.remarks.trim(),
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
    [judges, matchedJudge, evaluations, showToast, writeAuditEntry]
  );

  const saveRound1Draft = useCallback(
    async (
      teamId: string,
      judgeId: 'j1' | 'j2',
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
      judgeId: 'j1' | 'j2',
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
    async (teamId: string, judgeId: 'j1' | 'j2') => {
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
      judgeId: 'j1' | 'j2',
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
      judgeId: 'j1' | 'j2',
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
    async (teamId: string, judgeId: 'j1' | 'j2') => {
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

  const seedSampleEventData = useCallback(async () => {
    for (const p of SAMPLE_PROBLEMS) {
      await createProblemStatement(p);
    }
    for (const t of SAMPLE_TEAMS) {
      await registerTeam({
        name: t.name,
        collegeName: t.collegeName,
        departmentName: 'General',
        applicationType: 'online',
        members: t.members,
        registrationStatus: 'Registered',
      });
    }
    showToast('Loaded sample teams and problem statements', 'success');
  }, [createProblemStatement, registerTeam, showToast]);

  const value = useMemo<EvaluationContextValue>(
    () => ({
      firebaseUser,
      authLoading,
      authRole,
      isAdminAccount,
      matchedJudge,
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
      partitions,
      evaluations,
      auditLogs,
      admins,
      dataReady,
      updatePublicEventConfig,
      setRoundDuration,
      registerTeam,
      updateTeamDetails,
      reviewTeamRegistration,
      deleteTeam,
      createProblemStatement,
      updateProblemStatement,
      deleteProblemStatement,
      assignProblemToTeam,
      updateJudgeAccount,
      addAdminUser,
      configureRound1AndPartitions,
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
      publishFinalResults,
      seedSampleEventData,
      saveRound1Draft,
      submitRound1Evaluation,
      reopenOwnRound1Evaluation,
      saveRound2Draft,
      submitRound2Evaluation,
      reopenOwnRound2Evaluation,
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
      partitions,
      evaluations,
      auditLogs,
      admins,
      dataReady,
      updatePublicEventConfig,
      setRoundDuration,
      registerTeam,
      updateTeamDetails,
      reviewTeamRegistration,
      deleteTeam,
      createProblemStatement,
      updateProblemStatement,
      deleteProblemStatement,
      assignProblemToTeam,
      updateJudgeAccount,
      addAdminUser,
      configureRound1AndPartitions,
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
      publishFinalResults,
      seedSampleEventData,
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
