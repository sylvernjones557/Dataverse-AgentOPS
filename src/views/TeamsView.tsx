import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Eye,
  LayoutGrid,
  List,
  Loader2,
  Pencil,
  Plus,
  QrCode,
  Radio,
  RefreshCw,
  Search,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useEvaluation } from '../context/EvaluationContext';
import { SAMPLE_TEAMS } from '../data/defaults';
import {
  ApplicationType,
  ProblemStatement,
  RegistrationStatus,
  Team,
  TeamMemberContact,
} from '../types/evaluation';
import { collegeDepartmentKey, isTeamEligible } from '../utils/teamEligibility';
import {
  getTeamMemberContacts,
  isValidStudentEmail,
  isValidStudentMobile,
  sanitizeMemberContacts,
} from '../utils/teamContacts';
import {
  compareTeamIds,
  formatScore,
  getJudgeDisplayShortName,
  getTeamRound1Summary,
  isPresenceLive,
} from '../utils/scoring';
import { AppleModal } from '../components/AppleModal';
import { TeamOverviewModal } from '../components/TeamContactsView';

const EMPTY_CONTACT: TeamMemberContact = { name: '', email: '', mobile: '' };

export function TeamsView() {
  const {
    activeWorkspaceRole,
    matchedJudge,
    eventState,
    teams,
    judges,
    activeJudges,
    judgePresence,
    evaluations,
    problemStatements,
    qrRegistrations,
    navigate,
    registerTeam,
    updateTeamDetails,
    deleteTeam,
    nextTeamId,
    teamIdGaps,
    canCompactTeamIds,
    resequenceTeamIds,
    reviewTeamRegistration,
    assignProblemToTeam,
    createQrRegistrationSession,
    cancelQrRegistrationSession,
    importQrRegistrationSession,
    discardQrRegistrationSession,
    importCsvEventTeams,
    showToast,
  } = useEvaluation();

  const isAdmin = activeWorkspaceRole === 'admin';
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const chitUsageCount = (prob: ProblemStatement) =>
    prob.assignedTeamIds?.length ?? (prob.assignedTeamId ? 1 : 0);

  const collegeSuggestions = useMemo(
    () =>
      Array.from(
        new Set(
          teams
            .map((team) => team.collegeName?.trim())
            .filter((name): name is string => Boolean(name))
        )
      ).sort((a, b) => a.localeCompare(b)),
    [teams]
  );

  const reviewBadges = (team: Team) => (
    <div className="flex flex-wrap items-center gap-1.5">
      <span
        className={`rounded-[6px] border px-2 py-0.5 font-mono text-[10px] font-medium tracking-wide ${
          team.applicationType === 'on_spot'
            ? 'border-[#FF9F0A]/40 bg-[#FF9F0A]/15 text-[#FF9F0A]'
            : 'border-[#0A84FF]/30 bg-[#0A84FF]/10 text-[#64D2FF]'
        }`}
      >
        {team.applicationType === 'on_spot' ? 'ON-SPOT' : 'ONLINE'}
      </span>
      {(team.reviewStatus ?? 'approved') !== 'approved' && (
        <span
          className={`rounded-[6px] border px-2 py-0.5 font-mono text-[10px] font-medium tracking-wide ${
            team.reviewStatus === 'pending'
              ? 'border-warning/40 bg-warning/15 text-warning'
              : 'border-danger/40 bg-danger/15 text-danger'
          }`}
        >
          {team.reviewStatus === 'pending' ? 'REVIEW NEEDED' : 'REJECTED'}
        </span>
      )}
    </div>
  );

  const reviewActions = (team: Team) =>
    isAdmin &&
    team.reviewStatus === 'pending' ? (
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => void reviewTeamRegistration(team.id, 'approved')}
          className="min-h-8 rounded-[8px] border border-success/40 bg-success/10 px-2.5 text-[11px] font-semibold text-success hover:bg-success/20"
          title="Accept this registration"
        >
          Accept
        </button>
        <button
          type="button"
          onClick={() => void reviewTeamRegistration(team.id, 'rejected')}
          className="min-h-8 rounded-[8px] border border-danger/40 bg-danger/10 px-2.5 text-[11px] font-semibold text-danger hover:bg-danger/20"
          title="Reject this registration"
        >
          Reject
        </button>
      </div>
    ) : null;

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'id' | 'desc' | 'asc'>('id');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Register / Edit Team Modal
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<Team | null>(null);
  const [teamNameInput, setTeamNameInput] = useState('');
  const [collegeNameInput, setCollegeNameInput] = useState('');
  const [departmentNameInput, setDepartmentNameInput] = useState('');
  const [applicationTypeInput, setApplicationTypeInput] = useState<ApplicationType>('online');
  const [, setDuplicateDepartmentAlert] = useState(false);
  const [membersInput, setMembersInput] = useState<TeamMemberContact[]>([
    { ...EMPTY_CONTACT },
    { ...EMPTY_CONTACT },
  ]);
  const [regStatusInput, setRegStatusInput] =
    useState<RegistrationStatus>('Registered');
  const [problemCodeInput, setProblemCodeInput] = useState('');
  const [savingTeam, setSavingTeam] = useState(false);
  const [overviewTeam, setOverviewTeam] = useState<Team | null>(null);
  const [importingCsv, setImportingCsv] = useState(false);
  const [csvBannerDismissed, setCsvBannerDismissed] = useState(false);

  const missingCsvCount = useMemo(() => {
    const existingEmails = new Set(
      teams
        .map((t) => (t.memberContacts?.[0]?.email ?? '').trim().toLowerCase())
        .filter(Boolean)
    );
    return SAMPLE_TEAMS.filter((t) => {
      const email = (t.memberContacts?.[0]?.email ?? '').trim().toLowerCase();
      return !email || !existingEmails.has(email);
    }).length;
  }, [teams]);

  const placeholderSampleCount = useMemo(
    () =>
      teams.filter((t) =>
        (t.memberContacts?.[0]?.email ?? '').trim().toLowerCase().endsWith('@example.com')
      ).length,
    [teams]
  );

  const handleImportCsvTeams = async (replacePlaceholderSamples: boolean) => {
    setImportingCsv(true);
    try {
      await importCsvEventTeams({ replacePlaceholderSamples });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to register CSV teams', 'warning');
    } finally {
      setImportingCsv(false);
    }
  };

  const isDuplicateDepartmentInput = Boolean(
    collegeNameInput.trim() &&
      departmentNameInput.trim() &&
      teams.some(
        (team) =>
          team.id !== editingTeam?.id &&
          team.collegeDepartmentKey ===
            collegeDepartmentKey(collegeNameInput, departmentNameInput)
      )
  );

  // Delete confirmation & ID compacting
  const [teamToDelete, setTeamToDelete] = useState<Team | null>(null);
  const [deletingTeam, setDeletingTeam] = useState(false);
  const [compactingIds, setCompactingIds] = useState(false);

  // Chit Assignment Modal
  const [chitTeam, setChitTeam] = useState<Team | null>(null);
  const [selectedProblemCode, setSelectedProblemCode] = useState('');
  const [chitReason, setChitReason] = useState('Physical chit draw allocation');
  const [confirmReassign, setConfirmReassign] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [savingChit, setSavingChit] = useState(false);

  // QR Code On-Spot Registration Modal
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [activeQrToken, setActiveQrToken] = useState<string | null>(null);
  const [activeQrExpiresAtIso, setActiveQrExpiresAtIso] = useState<string>('');
  const [qrCreating, setQrCreating] = useState(false);
  const [qrSyncing, setQrSyncing] = useState(false);
  const [qrCopied, setQrCopied] = useState(false);
  const [qrTickMs, setQrTickMs] = useState(() => Date.now());
  const [qrCompletedTeamId, setQrCompletedTeamId] = useState<string | null>(null);
  const autoImportedTokenRef = useRef<string | null>(null);

  const activeQrSession = useMemo(
    () =>
      activeQrToken
        ? qrRegistrations.find((q) => q.token === activeQrToken) ?? null
        : null,
    [qrRegistrations, activeQrToken]
  );

  const pendingQrSubmissions = useMemo(
    () =>
      qrRegistrations.filter(
        (q) =>
          q.status === 'submitted' &&
          q.submission !== null &&
          q.token !== activeQrToken
      ),
    [qrRegistrations, activeQrToken]
  );

  useEffect(() => {
    if (!qrModalOpen) return;
    setQrTickMs(Date.now());
    const id = window.setInterval(() => setQrTickMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [qrModalOpen]);

  // Auto-sync the active QR session as soon as a student submits the public form
  useEffect(() => {
    if (!isAdmin || !qrModalOpen || !activeQrToken || !activeQrSession) return;
    if (activeQrSession.status === 'imported' && activeQrSession.teamId) {
      setQrCompletedTeamId(activeQrSession.teamId);
      setQrSyncing(false);
      return;
    }
    if (
      activeQrSession.status === 'submitted' &&
      autoImportedTokenRef.current !== activeQrToken
    ) {
      autoImportedTokenRef.current = activeQrToken;
      setQrSyncing(true);
      void importQrRegistrationSession(activeQrToken)
        .then((newTeamId) => {
          if (newTeamId) {
            setQrCompletedTeamId(newTeamId);
          }
        })
        .catch((err) => {
          autoImportedTokenRef.current = null;
          showToast(
            err instanceof Error
              ? err.message
              : 'Could not auto-sync QR registration.',
            'warning'
          );
        })
        .finally(() => {
          setQrSyncing(false);
        });
    }
  }, [
    isAdmin,
    qrModalOpen,
    activeQrToken,
    activeQrSession,
    importQrRegistrationSession,
    showToast,
  ]);

  const qrRemainingSec = useMemo(() => {
    const iso = activeQrSession?.expiresAtIso || activeQrExpiresAtIso;
    if (!iso) return 0;
    return Math.max(0, Math.floor((Date.parse(iso) - qrTickMs) / 1000));
  }, [activeQrSession?.expiresAtIso, activeQrExpiresAtIso, qrTickMs]);

  const qrUrl = useMemo(() => {
    if (!activeQrToken || typeof window === 'undefined') return '';
    return `${window.location.origin}/?qr=${encodeURIComponent(activeQrToken)}`;
  }, [activeQrToken]);

  const isLocalPreviewHost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname.includes('ais-dev'));

  const handleOpenQrModal = async () => {
    setQrModalOpen(true);
    setQrCreating(true);
    setQrCompletedTeamId(null);
    setQrCopied(false);
    autoImportedTokenRef.current = null;
    try {
      const { token, expiresAtIso } = await createQrRegistrationSession();
      setActiveQrToken(token);
      setActiveQrExpiresAtIso(expiresAtIso);
    } catch (err) {
      setQrModalOpen(false);
      showToast(
        err instanceof Error
          ? err.message
          : 'Unable to generate QR registration link.',
        'warning'
      );
    } finally {
      setQrCreating(false);
    }
  };

  const handleRegenerateQr = async () => {
    const prevToken = activeQrToken;
    setQrCreating(true);
    setQrCompletedTeamId(null);
    setQrCopied(false);
    autoImportedTokenRef.current = null;
    try {
      if (prevToken && activeQrSession?.status === 'open') {
        await cancelQrRegistrationSession(prevToken);
      }
      const { token, expiresAtIso } = await createQrRegistrationSession();
      setActiveQrToken(token);
      setActiveQrExpiresAtIso(expiresAtIso);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to regenerate QR link.',
        'warning'
      );
    } finally {
      setQrCreating(false);
    }
  };

  const handleCloseQrModal = async () => {
    const tokenToClose = activeQrToken;
    const isStillOpen = activeQrSession?.status === 'open';
    setQrModalOpen(false);
    setActiveQrToken(null);
    setActiveQrExpiresAtIso('');
    setQrCompletedTeamId(null);
    setQrCopied(false);
    autoImportedTokenRef.current = null;
    if (tokenToClose && isStillOpen) {
      await cancelQrRegistrationSession(tokenToClose);
    }
  };

  const handleCopyQrUrl = async () => {
    if (!qrUrl) return;
    try {
      await navigator.clipboard.writeText(qrUrl);
      setQrCopied(true);
      window.setTimeout(() => setQrCopied(false), 2000);
    } catch {
      showToast('Copy the link directly from the field below.', 'info');
    }
  };

  const visibleTeams = useMemo(
    () => (isAdmin ? teams : teams.filter(isTeamEligible)),
    [isAdmin, teams]
  );

  const livePresenceByTeam = useMemo(() => {
    const activeIds = new Set(activeJudges.map((j) => j.id));
    const map = new Map<
      string,
      Array<{ judgeId: string; shortName: string }>
    >();
    for (const p of judgePresence) {
      if (
        p.round !== 'round1' ||
        !p.activeTeamId ||
        (activeIds.size > 0 && !activeIds.has(p.judgeId)) ||
        !isPresenceLive(p, nowMs)
      ) {
        continue;
      }
      const list = map.get(p.activeTeamId) ?? [];
      list.push({
        judgeId: p.judgeId,
        shortName: getJudgeDisplayShortName(p.judgeId, judges, p.shortName),
      });
      map.set(p.activeTeamId, list);
    }
    return map;
  }, [judgePresence, activeJudges, judges, nowMs]);

  const teamViewRows = useMemo(() => {
    return visibleTeams.map((team) => {
      const summary = getTeamRound1Summary(team, activeJudges, evaluations);
      const liveEvaluators = livePresenceByTeam.get(team.id) ?? [];
      const isCollision = liveEvaluators.length >= 2;

      if (!isAdmin && matchedJudge) {
        const ownEval = summary.judgeRecords.find(
          (r) => r.judgeId === matchedJudge.id
        );
        const peerRecords = summary.judgeRecords.filter(
          (r) => r.judgeId !== matchedJudge.id
        );
        const peerLiveEvaluators = liveEvaluators.filter(
          (le) => le.judgeId !== matchedJudge.id
        );
        const statusLabel =
          ownEval?.status === 'Submitted'
            ? 'Evaluated'
            : ownEval?.status === 'Draft'
            ? 'Draft'
            : 'Pending';
        const peerBadges = peerRecords.map((rec) => ({
          judgeId: rec.judgeId,
          shortName: getJudgeDisplayShortName(rec.judgeId, judges, rec.judgeShortName),
          score: rec.total,
          status: rec.status,
        }));
        return {
          team,
          summary,
          displayScore: ownEval ? ownEval.total : null,
          statusLabel,
          footerCaption:
            peerRecords.length > 0
              ? `You · ${peerRecords.length} peer ${peerRecords.length === 1 ? 'eval' : 'evals'} saved`
              : 'Your Round 1 Score',
          judgeBadges: peerBadges,
          liveEvaluators: peerLiveEvaluators,
          allLiveCount: liveEvaluators.length,
          isCollision,
        };
      }

      const judgeBadges = summary.judgeRecords.map((rec) => ({
        judgeId: rec.judgeId,
        shortName: getJudgeDisplayShortName(rec.judgeId, judges, rec.judgeShortName),
        score: rec.total,
        status: rec.status,
      }));
      const submittedCount = summary.submittedRecords.length;

      return {
        team,
        summary,
        displayScore: summary.officialScore,
        statusLabel: summary.statusLabel,
        footerCaption:
          submittedCount > 0
            ? `Final Avg (${submittedCount} ${submittedCount === 1 ? 'Judge' : 'Judges'})`
            : summary.draftRecords.length > 0
            ? `${summary.draftRecords.length} Draft Saved`
            : 'Open Multi-Judge Pool',
        judgeBadges,
        liveEvaluators,
        allLiveCount: liveEvaluators.length,
        isCollision,
      };
    });
  }, [visibleTeams, isAdmin, matchedJudge, activeJudges, evaluations, judges, livePresenceByTeam]);

  const adminStats = useMemo(() => {
    const eligible = teamViewRows.filter((r) => isTeamEligible(r.team));
    const evaluated = eligible.filter((r) => r.summary.submittedRecords.length >= 1).length;
    const totalSubmissions = eligible.reduce(
      (acc, r) => acc + r.summary.submittedRecords.length,
      0
    );
    const collisionCount = teamViewRows.filter((r) => r.isCollision).length;
    return {
      eligibleCount: eligible.length,
      evaluated,
      totalSubmissions,
      collisionCount,
    };
  }, [teamViewRows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = teamViewRows.filter(({ team, statusLabel }) => {
      const matchesQuery =
        !q ||
        team.id.toLowerCase().includes(q) ||
        team.name.toLowerCase().includes(q) ||
        (team.collegeName ?? '').toLowerCase().includes(q) ||
        team.problemCode.toLowerCase().includes(q) ||
        team.members.some((m) => m.toLowerCase().includes(q));
      const matchesStatus =
        statusFilter === 'all' ||
        statusLabel === statusFilter ||
        team.registrationStatus === statusFilter;
      return matchesQuery && matchesStatus;
    });

    return [...list].sort((a, b) => {
      const scoreA = a.displayScore ?? -1;
      const scoreB = b.displayScore ?? -1;
      if (sortBy === 'desc') return scoreB - scoreA;
      if (sortBy === 'asc') return scoreA - scoreB;
      return compareTeamIds(a.team.id, b.team.id);
    });
  }, [teamViewRows, search, statusFilter, sortBy]);

  const openRegisterModal = () => {
    setEditingTeam(null);
    setTeamNameInput('');
    setCollegeNameInput('');
    setDepartmentNameInput('');
    setApplicationTypeInput('online');
    setDuplicateDepartmentAlert(false);
    setMembersInput([{ ...EMPTY_CONTACT }, { ...EMPTY_CONTACT }]);
    setRegStatusInput('Registered');
    setProblemCodeInput('');
    setTeamModalOpen(true);
  };

  const openEditModal = (team: Team) => {
    setEditingTeam(team);
    setTeamNameInput(team.name);
    setCollegeNameInput(team.collegeName ?? '');
    setDepartmentNameInput(team.departmentName ?? '');
    setApplicationTypeInput(team.applicationType ?? 'online');
    setDuplicateDepartmentAlert(false);
    const existingContacts = getTeamMemberContacts(team);
    setMembersInput(
      existingContacts.length > 0 ? existingContacts : [{ ...EMPTY_CONTACT }]
    );
    setRegStatusInput(team.registrationStatus);
    setProblemCodeInput(team.problemCode || '');
    setTeamModalOpen(true);
  };

  const openChitModal = (team: Team) => {
    setChitTeam(team);
    setSelectedProblemCode(team.problemCode);
    setChitReason('Physical chit draw allocation');
    setConfirmReassign(false);
    setAssignError(null);
  };

  const handleSaveTeam = async () => {
    const cleanContacts = sanitizeMemberContacts(membersInput);
    const cleanMembers = cleanContacts.map((c) => c.name).filter(Boolean);
    if (!teamNameInput.trim()) {
      showToast('Team name is required.', 'warning');
      return;
    }
    if (!collegeNameInput.trim()) {
      showToast('College name is required.', 'warning');
      return;
    }
    if (!departmentNameInput.trim()) {
      showToast('Department name is required.', 'warning');
      return;
    }
    if (cleanContacts.length === 0 || cleanContacts.length > 3) {
      showToast('Enter details for 1 to 3 students.', 'warning');
      return;
    }
    for (let i = 0; i < cleanContacts.length; i++) {
      const c = cleanContacts[i];
      if (!c.name) {
        showToast(`Enter Student ${i + 1} full name.`, 'warning');
        return;
      }
      if (i === 0) {
        if (!isValidStudentEmail(c.email)) {
          showToast(
            `Enter a valid email ID (Gmail or any email) for Student 1 (${c.name}).`,
            'warning'
          );
          return;
        }
        if (!isValidStudentMobile(c.mobile)) {
          showToast(
            `Enter a valid 10 to 15 digit mobile number for Student 1 (${c.name}).`,
            'warning'
          );
          return;
        }
      } else {
        if (c.email && !isValidStudentEmail(c.email)) {
          showToast(
            `Enter a valid email ID for Student ${i + 1} (${c.name}) or leave it blank.`,
            'warning'
          );
          return;
        }
        if (c.mobile && !isValidStudentMobile(c.mobile)) {
          showToast(
            `Enter a valid 10 to 15 digit mobile number for Student ${i + 1} (${c.name}) or leave it blank.`,
            'warning'
          );
          return;
        }
      }
    }
    const key = collegeDepartmentKey(collegeNameInput, departmentNameInput);
    const duplicate = teams.some(
      (team) => team.id !== editingTeam?.id && team.collegeDepartmentKey === key
    );
    if (duplicate && editingTeam?.reviewStatus !== 'pending') {
      showToast(
        'Same college and department already registered — this team will be saved as Review Needed.',
        'warning'
      );
    }
    setSavingTeam(true);
    try {
      if (editingTeam) {
        await updateTeamDetails(editingTeam.id, {
          name: teamNameInput,
          collegeName: collegeNameInput,
          departmentName: departmentNameInput,
          applicationType: applicationTypeInput,
          members: cleanMembers,
          memberContacts: cleanContacts,
          registrationStatus: regStatusInput,
          problemCode: problemCodeInput,
        });
      } else {
        await registerTeam({
          name: teamNameInput,
          collegeName: collegeNameInput,
          departmentName: departmentNameInput,
          applicationType: applicationTypeInput,
          members: cleanMembers,
          memberContacts: cleanContacts,
          registrationStatus: regStatusInput,
          problemCode: problemCodeInput,
        });
      }
      setTeamModalOpen(false);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not save team.',
        'warning'
      );
    } finally {
      setSavingTeam(false);
    }
  };

  const handleDeleteTeam = async () => {
    if (!teamToDelete) return;
    setDeletingTeam(true);
    try {
      await deleteTeam(teamToDelete.id);
      setTeamToDelete(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not delete team.',
        'warning'
      );
    } finally {
      setDeletingTeam(false);
    }
  };

  const handleCompactIds = async () => {
    setCompactingIds(true);
    try {
      await resequenceTeamIds();
    } finally {
      setCompactingIds(false);
    }
  };

  const handleAssignChit = async () => {
    if (!chitTeam) return;
    setAssignError(null);
    setSavingChit(true);
    try {
      await assignProblemToTeam({
        teamId: chitTeam.id,
        problemCode: selectedProblemCode,
        reason: chitReason,
        confirmReassign,
      });
      setChitTeam(null);
    } catch (err) {
      setAssignError(
        err instanceof Error ? err.message : 'Unable to assign problem code.'
      );
    } finally {
      setSavingChit(false);
    }
  };

  if (!isAdmin && eventState.round1Status !== 'in_progress') {
    const isCompleted = eventState.round1Status === 'completed';
    return (
      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-8 max-w-4xl w-full flex flex-col gap-4">
        <section className="apple-card rounded-[20px] p-8 text-center flex flex-col items-center gap-3">
          <h1 className="text-[22px] font-semibold text-on-surface">
            {isCompleted
              ? 'Round 1 Completed — Admin Shortlisting in Progress'
              : 'Round 1 Has Not Started Yet'}
          </h1>
          <p className="text-[14px] text-text-secondary max-w-md">
            {isCompleted
              ? 'Round 1 is locked and teams are hidden from the Judge portal while the Admin discusses scores and selects teams for Round 2.'
              : 'Round 1 teams will appear here once the Admin starts Round 1.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 mt-2">
            <button
              type="button"
              onClick={() => navigate('overview')}
              className="apple-btn-primary min-h-10 px-4 rounded-[11px] text-[13.5px] font-semibold"
            >
              Go to Overview
            </button>
            {eventState.round2Status === 'in_progress' && (
              <button
                type="button"
                onClick={() => navigate('agentxec')}
                className="apple-btn-secondary min-h-10 px-4 rounded-[11px] text-[13.5px] font-medium"
              >
                Open Round 2 AGENTXEC
              </button>
            )}
          </div>
        </section>
      </main>
    );
  }

  return (
    <>
      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-9 max-w-6xl w-full flex flex-col gap-5 lg:gap-6">
        {/* Page Title */}
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-[26px] lg:text-[32px] leading-[32px] lg:leading-[38px] tracking-[-0.025em] font-semibold text-on-surface">
              {isAdmin ? 'Teams & Chit Allocation' : 'Round 1 Teams'}
            </h1>
            <p className="text-[14px] lg:text-[15px] text-text-secondary">
              {isAdmin
                ? 'Register teams (AG-01+), assign problem codes (AP-01+), monitor judge collisions, and inspect averaged Round 1 marks.'
                : 'Select any team to score Round 1. Badges show teams already evaluated by other judges or currently being scored live.'}
            </p>
          </div>

          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className="inline-flex items-center gap-1.5 min-h-10 px-3 rounded-[11px] bg-white/[0.06] border border-white/[0.1] font-mono text-[12px] text-[#64D2FF] whitespace-nowrap"
                title="Next Team ID that will be assigned (automatically fills deleted gaps first)"
              >
                Next ID: <strong className="text-white">{nextTeamId}</strong>
              </span>
              <button
                type="button"
                onClick={openRegisterModal}
                className="apple-btn-primary inline-flex items-center gap-1.5 min-h-10 px-4 rounded-[11px] text-[13.5px] font-semibold whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Register Team</span>
              </button>
              <button
                type="button"
                onClick={() => void handleOpenQrModal()}
                className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-4 rounded-[11px] text-[13.5px] font-semibold whitespace-nowrap border-[#0A84FF]/35 text-[#64D2FF] hover:bg-[#0A84FF]/15"
              >
                <QrCode className="w-4 h-4" />
                <span>QR Code Registration</span>
              </button>
            </div>
          )}
        </section>

        {/* Pending QR Submissions Queue (if submitted after modal was closed) */}
        {isAdmin && pendingQrSubmissions.length > 0 && (
          <section
            aria-label="Pending QR registrations"
            className="apple-card rounded-[16px] p-4 border-[#0A84FF]/40 bg-[#0A84FF]/5 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <QrCode className="w-4 h-4 text-[#64D2FF]" />
                <h2 className="text-[14px] font-semibold text-on-surface">
                  Pending QR Registrations ({pendingQrSubmissions.length})
                </h2>
              </div>
              <span className="text-[12px] text-text-secondary">
                Submitted while QR modal was closed
              </span>
            </div>
            <div className="flex flex-col gap-2">
              {pendingQrSubmissions.map((item) => (
                <div
                  key={item.token}
                  className="rounded-[12px] bg-white/[0.04] border border-white/[0.08] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold text-on-surface truncate">
                      {item.submission?.teamName}
                    </p>
                    <p className="text-[12px] text-text-secondary truncate">
                      {item.submission?.collegeName} · {item.submission?.departmentName} ·{' '}
                      {item.submission?.memberContacts.length ?? 0} member(s)
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void importQrRegistrationSession(item.token)}
                      className="apple-btn-primary min-h-8 px-3 rounded-[9px] text-[12px] font-semibold"
                    >
                      Add to Teams
                    </button>
                    <button
                      type="button"
                      onClick={() => void discardQrRegistrationSession(item.token)}
                      className="min-h-8 px-2.5 rounded-[9px] border border-white/[0.1] text-[12px] text-text-secondary hover:text-danger hover:border-danger/40"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* One-Click CSV Team Registration Banner */}
        {isAdmin && missingCsvCount > 0 && !csvBannerDismissed && (
          <section
            aria-label="CSV team registration"
            className="apple-card rounded-[16px] p-4 border-success/35 bg-success/5 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="min-w-0 flex flex-col gap-0.5">
              <p className="text-[13.5px] font-semibold text-on-surface">
                {missingCsvCount} CSV Event Team{missingCsvCount === 1 ? '' : 's'} Ready to Register
              </p>
              <p className="text-[12px] text-text-secondary">
                Extracted from dataverse CSV (Madras Christian College removed) · Defaults: Online · Registered · Unassigned Chit
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={importingCsv}
                onClick={() => void handleImportCsvTeams(false)}
                className="apple-btn-primary inline-flex items-center gap-1.5 min-h-9 px-3.5 rounded-[10px] text-[12.5px] font-semibold whitespace-nowrap disabled:opacity-50"
              >
                {importingCsv ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                <span>
                  {importingCsv ? 'Registering...' : `Register ${missingCsvCount} CSV Team${missingCsvCount === 1 ? '' : 's'}`}
                </span>
              </button>
              {placeholderSampleCount > 0 && (
                <button
                  type="button"
                  disabled={importingCsv}
                  onClick={() => void handleImportCsvTeams(true)}
                  className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-9 px-3.5 rounded-[10px] text-[12.5px] font-medium whitespace-nowrap disabled:opacity-50"
                >
                  <span>Replace {placeholderSampleCount} Placeholder Sample(s) &amp; Register</span>
                </button>
              )}
              <button
                type="button"
                disabled={importingCsv}
                onClick={() => setCsvBannerDismissed(true)}
                className="min-h-9 px-2.5 rounded-[10px] border border-white/[0.1] text-[12px] text-text-secondary hover:text-on-surface"
              >
                Dismiss
              </button>
            </div>
          </section>
        )}

        {/* Admin Live Summary Strip */}
        {isAdmin && (
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <article className="apple-card rounded-[16px] p-3.5">
              <p className="text-[11.5px] font-medium text-text-secondary">
                Eligible Teams
              </p>
              <p className="text-[22px] font-semibold text-on-surface tabular-nums mt-0.5">
                {adminStats.eligibleCount}
              </p>
            </article>
            <article className="apple-card rounded-[16px] p-3.5">
              <p className="text-[11.5px] font-medium text-text-secondary">
                Teams Evaluated
              </p>
              <p className="text-[22px] font-semibold text-success tabular-nums mt-0.5">
                {adminStats.evaluated}{' '}
                <span className="text-[13px] font-normal text-text-secondary">
                  / {adminStats.eligibleCount}
                </span>
              </p>
            </article>
            <article className="apple-card rounded-[16px] p-3.5">
              <p className="text-[11.5px] font-medium text-text-secondary">
                Total Judge Marks
              </p>
              <p className="text-[22px] font-semibold text-[#64D2FF] tabular-nums mt-0.5">
                {adminStats.totalSubmissions}
              </p>
            </article>
            <article
              className={`apple-card rounded-[16px] p-3.5 ${
                adminStats.collisionCount > 0 ? 'border-warning/40 bg-warning/5' : ''
              }`}
            >
              <p className="text-[11.5px] font-medium text-text-secondary">
                Live Judge Collisions
              </p>
              <p
                className={`text-[22px] font-semibold tabular-nums mt-0.5 ${
                  adminStats.collisionCount > 0 ? 'text-warning' : 'text-on-surface'
                }`}
              >
                {adminStats.collisionCount > 0
                  ? `${adminStats.collisionCount} Active`
                  : '0 Active'}
              </p>
            </article>
          </section>
        )}

        {/* Team ID Sequence Gap Banner */}
        {isAdmin && teamIdGaps.length > 0 && (
          <section
            aria-label="Team ID sequence status"
            className="apple-card rounded-[16px] px-4 py-3 border-[#FF9F0A]/35 bg-[#FF9F0A]/5 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex flex-col gap-0.5 min-w-0">
              <p className="text-[13px] font-semibold text-on-surface">
                Free Team ID Slot{teamIdGaps.length > 1 ? 's' : ''}:{' '}
                <span className="font-mono text-[#FF9F0A]">
                  {teamIdGaps.join(', ')}
                </span>
              </p>
              <p className="text-[12px] text-text-secondary">
                {canCompactTeamIds
                  ? `The next team registered automatically reuses ${nextTeamId}, or you can renumber the existing list sequentially from AG-01.`
                  : `Higher-numbered teams already have judge marks so their IDs stay fixed; the next team registered will automatically fill ${nextTeamId}.`}
              </p>
            </div>
            {canCompactTeamIds && (
              <button
                type="button"
                disabled={compactingIds}
                onClick={() => void handleCompactIds()}
                className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-9 px-3.5 rounded-[10px] text-[12.5px] font-semibold text-[#FF9F0A] border-[#FF9F0A]/40 hover:bg-[#FF9F0A]/15 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${compactingIds ? 'motion-safe:animate-spin' : ''}`}
                />
                <span>
                  {compactingIds ? 'Renumbering…' : 'Renumber IDs (AG-01…)'}
                </span>
              </button>
            )}
          </section>
        )}

        {/* Filter & View Toolbar */}
        <section
          aria-label="Team filters"
          className="apple-card rounded-[16px] p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
        >
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 flex-1">
            <div className="relative flex items-center w-full sm:flex-1 sm:min-w-[210px] sm:max-w-xs">
              <Search
                className="w-4 h-4 text-[#98989D] absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, team, college, student, or code..."
                aria-label="Search teams"
                className="w-full min-h-10 pl-9 pr-3 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[13.5px] placeholder:text-[#98989D] focus:bg-white/[0.1] focus:border-[#0A84FF] focus:outline-none transition-all"
              />
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
              <div className="relative">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filter by status"
                  className="appearance-none w-full min-h-10 pl-3 pr-8 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[12.5px] font-medium focus:border-[#0A84FF] focus:outline-none cursor-pointer"
                >
                  <option value="all" className="bg-[#1C1C1E]">All Statuses</option>
                  <option value="Evaluated" className="bg-[#1C1C1E]">Evaluated</option>
                  <option value="Draft" className="bg-[#1C1C1E]">Draft</option>
                  <option value="Pending" className="bg-[#1C1C1E]">Pending</option>
                  {isAdmin && (
                    <>
                      <option value="Registered" className="bg-[#1C1C1E]">Registered</option>
                      <option value="Checked In" className="bg-[#1C1C1E]">Checked In</option>
                      <option value="Withdrawn" className="bg-[#1C1C1E]">Withdrawn</option>
                    </>
                  )}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#98989D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              <div className="relative">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'id' | 'desc' | 'asc')}
                  aria-label="Sort teams"
                  className="appearance-none w-full min-h-10 pl-3 pr-8 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[12.5px] font-medium focus:border-[#0A84FF] focus:outline-none cursor-pointer"
                >
                  <option value="id" className="bg-[#1C1C1E]">Sort: Team ID</option>
                  <option value="desc" className="bg-[#1C1C1E]">Score: High to Low</option>
                  <option value="asc" className="bg-[#1C1C1E]">Score: Low to High</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#98989D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          <div
            className="hidden sm:inline-flex items-center self-start lg:self-auto bg-white/[0.07] rounded-[9px] p-[2.5px] border border-white/[0.06] shrink-0"
            role="group"
            aria-label="View mode"
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] text-[12px] font-medium transition-all ${
                viewMode === 'grid'
                  ? 'bg-[#3A3A3C] text-white shadow'
                  : 'text-text-secondary hover:text-on-surface'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] text-[12px] font-medium transition-all ${
                viewMode === 'list'
                  ? 'bg-[#3A3A3C] text-white shadow'
                  : 'text-text-secondary hover:text-on-surface'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>List</span>
            </button>
          </div>
        </section>

        {/* Teams Grid / List */}
        {filteredRows.length === 0 ? (
          <section className="apple-card rounded-[20px] p-10 flex flex-col items-center justify-center text-center gap-3">
            <p className="text-[17px] font-semibold text-on-surface">
              {visibleTeams.length === 0 ? 'No Teams Available' : 'No Matching Teams'}
            </p>
            <p className="text-[14px] text-text-secondary max-w-md">
              {visibleTeams.length === 0
                ? isAdmin
                  ? 'Register your first team using the Register Team button above.'
                  : 'Eligible teams will appear here once registered.'
                : 'Try adjusting your search query or filters.'}
            </p>
          </section>
        ) : (
          <section
            aria-label="Participating teams"
            className={
              viewMode === 'grid'
                ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 lg:gap-4 items-stretch'
                : 'grid grid-cols-1 gap-2'
            }
          >
            {filteredRows.map(
              ({
                team,
                displayScore,
                statusLabel,
                footerCaption,
                judgeBadges,
                liveEvaluators,
                isCollision,
              }) => {
                const isEvaluated = statusLabel === 'Evaluated';
                const isDraft = statusLabel === 'Draft';

                const statusColor = isEvaluated
                  ? 'text-success'
                  : isDraft
                  ? 'text-[#0A84FF]'
                  : 'text-warning';

                const liveLabel =
                  liveEvaluators.length > 0
                    ? isCollision
                      ? `Collision · ${liveEvaluators.map((l) => l.shortName).join(' & ')} live`
                      : `${liveEvaluators.map((l) => l.shortName).join(', ')} evaluating now`
                    : null;

                if (viewMode === 'list') {
                  return (
                    <div
                      key={team.id}
                      className={`apple-card rounded-[14px] px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-[#2C2C2E]/85 transition-all ${
                        isCollision ? 'border-warning/40' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => navigate('evaluate-r1', team.id)}
                        className="flex items-center gap-4 min-w-[240px] text-left flex-1"
                      >
                        <span className="font-mono text-[13px] font-medium text-[#0A84FF] w-14">
                          {team.id}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[15.5px] font-medium text-on-surface tracking-[-0.01em] truncate">
                            {team.name}
                          </p>
                          {team.collegeName && (
                            <p className="text-[12px] text-[#8E8E93] truncate">
                              {team.collegeName}
                            </p>
                          )}
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            {reviewBadges(team)}
                            {liveLabel && (
                              <span
                                className={`inline-flex items-center gap-1 rounded-[6px] border px-2 py-0.5 text-[10px] font-semibold ${
                                  isCollision
                                    ? 'border-warning/40 bg-warning/15 text-warning'
                                    : 'border-[#64D2FF]/40 bg-[#64D2FF]/15 text-[#64D2FF]'
                                }`}
                              >
                                <Radio className="w-2.5 h-2.5 animate-pulse" />
                                {liveLabel}
                              </span>
                            )}
                            {judgeBadges.map((jb) => (
                              <span
                                key={jb.judgeId}
                                className="rounded-[6px] border border-white/[0.08] bg-white/[0.05] px-2 py-0.5 text-[10px] font-medium text-text-secondary tabular-nums"
                              >
                                {!isAdmin ? 'Already Evaluated · ' : ''}
                                {jb.shortName}:{' '}
                                <span className="text-on-surface">
                                  {formatScore(jb.score)}
                                </span>
                                {jb.status === 'Draft' ? ' (Draft)' : ''}
                              </span>
                            ))}
                          </div>
                          <p className="text-[13px] text-text-secondary truncate mt-1">
                            {team.departmentName ? `${team.departmentName} · ` : ''}
                            {team.members.join(', ')}
                          </p>
                        </div>
                      </button>
                      <div className="flex flex-wrap items-center gap-4">
                        {reviewActions(team)}
                        <span className="font-mono text-[12px] text-text-secondary bg-white/[0.06] px-2 py-0.5 rounded-[6px] border border-white/[0.08]">
                          {team.problemCode || 'No Chit'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setOverviewTeam(team)}
                          className="p-1.5 rounded-[8px] text-text-secondary hover:text-[#64D2FF] hover:bg-white/[0.08] no-print"
                          aria-label={`View team overview for ${team.id}`}
                          title="View team details & student contacts"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {isAdmin && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openChitModal(team)}
                              className="p-1.5 rounded-[8px] text-text-secondary hover:text-[#64D2FF] hover:bg-white/[0.08]"
                              title="Assign problem chit"
                            >
                              <Tag className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(team)}
                              className="p-1.5 rounded-[8px] text-text-secondary hover:text-on-surface hover:bg-white/[0.08]"
                              title="Edit team"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setTeamToDelete(team)}
                              className="p-1.5 rounded-[8px] text-text-secondary hover:text-danger hover:bg-danger/10"
                              title="Delete team"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                        <span
                          className={`text-[12.5px] font-semibold w-24 text-right ${statusColor}`}
                        >
                          {statusLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => navigate('evaluate-r1', team.id)}
                          className="text-[18px] font-semibold text-on-surface tabular-nums w-24 text-right"
                        >
                          {displayScore === null ? '—' : formatScore(displayScore)}{' '}
                          <span className="text-[13px] text-text-secondary font-normal">
                            / 50
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <article
                    key={team.id}
                    className={`apple-card rounded-[18px] p-5 flex flex-col justify-between gap-4 hover:bg-[#2C2C2E]/80 hover:border-white/[0.16] transition-all h-full ${
                      isCollision ? 'border-warning/40' : ''
                    }`}
                  >
                    <div className="flex flex-col gap-2 w-full">
                      <header className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => navigate('evaluate-r1', team.id)}
                          className="text-left"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[12.5px] font-medium text-[#0A84FF]">
                              {team.id}
                            </span>
                            {team.registrationStatus !== 'Registered' && (
                              <span className="text-[11px] font-medium text-text-secondary">
                                · {team.registrationStatus}
                              </span>
                            )}
                          </div>
                          <h2 className="text-[17px] leading-[22px] tracking-[-0.015em] font-semibold text-on-surface mt-0.5 hover:text-[#64D2FF] transition-colors">
                            {team.name}
                          </h2>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-mono text-[11.5px] font-medium text-text-secondary bg-white/[0.06] px-2 py-0.5 rounded-[6px] border border-white/[0.08]">
                            {team.problemCode || 'No Chit'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setOverviewTeam(team)}
                            className="p-1.5 rounded-[8px] text-text-secondary hover:text-[#64D2FF] hover:bg-white/[0.08] no-print"
                            aria-label={`View team overview for ${team.id}`}
                            title="View team details & student contacts"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => openChitModal(team)}
                                className="p-1.5 rounded-[8px] text-text-secondary hover:text-[#64D2FF] hover:bg-white/[0.08]"
                                aria-label={`Assign problem chit for ${team.id}`}
                                title="Assign problem chit"
                              >
                                <Tag className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditModal(team)}
                                className="p-1.5 rounded-[8px] text-text-secondary hover:text-on-surface hover:bg-white/[0.08]"
                                aria-label={`Edit ${team.id}`}
                                title="Edit team"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setTeamToDelete(team)}
                                className="p-1.5 rounded-[8px] text-text-secondary hover:text-danger hover:bg-danger/10"
                                aria-label={`Delete ${team.id}`}
                                title="Delete team"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </header>

                      {team.collegeName && (
                        <p className="text-[12.5px] font-medium text-[#98989D] truncate">
                          {team.collegeName}
                          {team.departmentName ? ` · ${team.departmentName}` : ''}
                        </p>
                      )}
                      <div>{reviewBadges(team)}</div>
                      {reviewActions(team)}

                      <p className="text-[13.5px] text-text-secondary leading-snug">
                        {team.members.join(', ')}
                      </p>

                      {liveLabel && (
                        <div
                          className={`inline-flex items-center gap-1.5 w-fit px-2.5 py-1 rounded-[8px] border text-[11px] font-semibold ${
                            isCollision
                              ? 'border-warning/40 bg-warning/15 text-warning'
                              : 'border-[#64D2FF]/35 bg-[#64D2FF]/10 text-[#64D2FF]'
                          }`}
                        >
                          <Radio className="w-3 h-3 animate-pulse shrink-0" />
                          <span>{liveLabel}</span>
                        </div>
                      )}

                      {judgeBadges.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {judgeBadges.map((jb) => (
                            <span
                              key={jb.judgeId}
                              className={`text-[11px] font-medium px-2 py-0.5 rounded-[6px] border tabular-nums ${
                                jb.status === 'Submitted'
                                  ? 'bg-success/10 border-success/25 text-success'
                                  : 'bg-[#0A84FF]/10 border-[#0A84FF]/25 text-[#64D2FF]'
                              }`}
                            >
                              {!isAdmin ? 'Already Evaluated · ' : ''}
                              {jb.shortName}:{' '}
                              <span className="text-on-surface font-semibold">
                                {formatScore(jb.score)}
                              </span>
                              {jb.status === 'Draft' ? ' (Draft)' : ''}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate('evaluate-r1', team.id)}
                      className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2 w-full text-left"
                    >
                      <div className="flex flex-col">
                        <span className="text-[11px] font-medium text-text-secondary">
                          {footerCaption}
                        </span>
                        <span
                          className={`text-[12.5px] font-semibold mt-0.5 ${statusColor}`}
                        >
                          {statusLabel}
                        </span>
                      </div>
                      <span
                        className={`text-[20px] font-semibold tabular-nums tracking-[-0.015em] ${
                          displayScore === null ? 'text-text-secondary' : 'text-on-surface'
                        }`}
                      >
                        {displayScore === null ? '—' : formatScore(displayScore)}{' '}
                        <span className="text-[13.5px] text-text-secondary font-normal">
                          / 50
                        </span>
                      </span>
                    </button>
                  </article>
                );
              }
            )}
          </section>
        )}
      </main>

      {/* Register / Edit Team Modal */}
      <AppleModal
        open={teamModalOpen}
        onClose={() => setTeamModalOpen(false)}
        maxWidthClass="max-w-xl"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[19px] font-semibold text-on-surface">
              {editingTeam ? `Edit ${editingTeam.id}` : 'Register New Team'}
            </h2>
            {!editingTeam && (
              <span className="font-mono text-[11.5px] font-semibold text-[#64D2FF] bg-[#0A84FF]/12 border border-[#0A84FF]/30 px-2 py-0.5 rounded-[7px]">
                Assigns {nextTeamId}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setTeamModalOpen(false)}
            aria-label="Close modal"
            className="p-2 rounded-[8px] text-text-secondary hover:text-on-surface hover:bg-white/[0.08]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-text-secondary">
            Team Name
          </span>
          <input
            type="text"
            maxLength={100}
            value={teamNameInput}
            onChange={(e) => setTeamNameInput(e.target.value)}
            placeholder="e.g., Neural Architects"
            className="min-h-11 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-text-secondary">
            College Name
          </span>
          <input
            type="text"
            list="known-colleges"
            maxLength={160}
            value={collegeNameInput}
            onChange={(e) => setCollegeNameInput(e.target.value)}
            placeholder="Start typing a registered college name…"
            className="min-h-11 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
          />
          <datalist id="known-colleges">
            {collegeSuggestions.map((college) => (
              <option key={college} value={college} />
            ))}
          </datalist>
          {collegeSuggestions.length > 0 && (
            <span className="text-[11px] text-text-secondary">
              Existing colleges: {collegeSuggestions.slice(0, 3).join(' · ')}
              {collegeSuggestions.length > 3 ? ' · …' : ''}
            </span>
          )}
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-text-secondary">
            Department Name
          </span>
          <input
            type="text"
            maxLength={120}
            value={departmentNameInput}
            onChange={(e) => {
              setDepartmentNameInput(e.target.value);
              setDuplicateDepartmentAlert(false);
            }}
            placeholder="e.g., Department of Data Science"
            className={`min-h-11 px-3 rounded-[10px] bg-white/[0.07] border text-[14px] text-on-surface focus:outline-none ${
              isDuplicateDepartmentInput
                ? 'border-warning focus:border-warning'
                : 'border-white/[0.09] focus:border-[#0A84FF]'
            }`}
          />
          {isDuplicateDepartmentInput && (
            <span className="flex items-start gap-1.5 text-[11.5px] text-warning">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              Same college and department is already registered. This team will
              be saved as <strong>Review Needed</strong> until an admin accepts it.
            </span>
          )}
        </label>

        <div className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-text-secondary">
            Application Type
          </span>
          <div className="grid grid-cols-2 gap-2">
            {(['online', 'on_spot'] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setApplicationTypeInput(type)}
                className={`min-h-10 rounded-[9px] border text-[12.5px] font-semibold transition-colors ${
                  applicationTypeInput === type
                    ? type === 'on_spot'
                      ? 'border-[#FF9F0A]/60 bg-[#FF9F0A]/15 text-[#FF9F0A]'
                      : 'border-[#0A84FF]/60 bg-[#0A84FF]/15 text-[#64D2FF]'
                    : 'border-white/[0.10] bg-white/[0.04] text-text-secondary hover:text-white'
                }`}
              >
                {type === 'on_spot' ? 'On-Spot' : 'Online Apply'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-text-secondary">
              Student Members (1 to 3 — Student 1 contact required)
            </span>
            {membersInput.length < 3 && (
              <button
                type="button"
                onClick={() =>
                  setMembersInput((prev) => [...prev, { ...EMPTY_CONTACT }])
                }
                className="text-[12px] font-medium text-[#0A84FF] hover:opacity-80 min-h-8 px-1"
              >
                + Add Student
              </button>
            )}
          </div>
          {membersInput.map((member, idx) => (
            <div
              key={idx}
              className="rounded-[12px] bg-white/[0.04] border border-white/[0.08] p-3 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-semibold text-[#64D2FF]">
                  {idx === 0
                    ? 'Student 1 (Primary Contact — Email & Mobile required)'
                    : `Student ${idx + 1} (Email & Mobile optional)`}
                </span>
                {membersInput.length > 1 && idx > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setMembersInput((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="min-w-8 min-h-8 flex items-center justify-center rounded-[8px] text-text-secondary hover:text-danger hover:bg-white/[0.06]"
                    aria-label={`Remove student ${idx + 1}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <input
                type="text"
                maxLength={100}
                value={member.name}
                onChange={(e) => {
                  const val = e.target.value;
                  setMembersInput((prev) =>
                    prev.map((m, i) => (i === idx ? { ...m, name: val } : m))
                  );
                }}
                placeholder={
                  idx === 0
                    ? 'Student 1 full name *'
                    : `Student ${idx + 1} full name (optional)`
                }
                className="w-full min-h-10 px-3 rounded-[9px] bg-white/[0.07] border border-white/[0.09] text-[13.5px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="email"
                  maxLength={200}
                  autoComplete="off"
                  value={member.email}
                  onChange={(e) => {
                    const val = e.target.value;
                    setMembersInput((prev) =>
                      prev.map((m, i) => (i === idx ? { ...m, email: val } : m))
                    );
                  }}
                  placeholder={
                    idx === 0
                      ? 'Student 1 Email ID (e.g., name@gmail.com) *'
                      : `Student ${idx + 1} Email ID (optional)`
                  }
                  aria-label={`Student ${idx + 1} Email ID`}
                  className="w-full min-h-10 px-3 rounded-[9px] bg-white/[0.07] border border-white/[0.09] text-[13px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
                />
                <input
                  type="tel"
                  inputMode="tel"
                  maxLength={24}
                  autoComplete="off"
                  value={member.mobile}
                  onChange={(e) => {
                    const val = e.target.value;
                    setMembersInput((prev) =>
                      prev.map((m, i) => (i === idx ? { ...m, mobile: val } : m))
                    );
                  }}
                  placeholder={
                    idx === 0
                      ? 'Student 1 Mobile Number *'
                      : `Student ${idx + 1} Mobile Number (optional)`
                  }
                  aria-label={`Student ${idx + 1} Mobile Number`}
                  className="w-full min-h-10 px-3 rounded-[9px] bg-white/[0.07] border border-white/[0.09] text-[13px] text-on-surface font-mono focus:border-[#0A84FF] focus:outline-none"
                />
              </div>
            </div>
          ))}
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-text-secondary">
            Registration Status
          </span>
          <select
            value={regStatusInput}
            onChange={(e) =>
              setRegStatusInput(e.target.value as RegistrationStatus)
            }
            className="min-h-11 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
          >
            <option value="Registered" className="bg-[#1C1C1E]">
              Registered
            </option>
            <option value="Checked In" className="bg-[#1C1C1E]">
              Checked In
            </option>
            <option value="Withdrawn" className="bg-[#1C1C1E]">
              Withdrawn
            </option>
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-text-secondary">
            Problem Code (Chit)
          </span>
          <select
            value={problemCodeInput}
            onChange={(e) => setProblemCodeInput(e.target.value)}
            className="min-h-11 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
          >
            <option value="" className="bg-[#1C1C1E]">
              — Unassigned —
            </option>
            {problemStatements.map((prob) => (
              <option key={prob.code} value={prob.code} className="bg-[#1C1C1E]">
                {prob.code} · {prob.title}
                {chitUsageCount(prob) > 0
                  ? ` (used by ${chitUsageCount(prob)})`
                  : ' (free)'}
              </option>
            ))}
          </select>
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setTeamModalOpen(false)}
            className="apple-btn-secondary min-h-10 px-4 rounded-[11px] text-[14px] font-medium"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={savingTeam}
            onClick={handleSaveTeam}
            className="apple-btn-primary min-h-10 px-5 rounded-[11px] text-[14px] font-semibold disabled:opacity-50"
          >
            {savingTeam
              ? 'Saving...'
              : editingTeam
              ? 'Save Changes'
              : 'Register Team'}
          </button>
        </div>
      </AppleModal>

      {/* Chit Problem Assignment Modal */}
      <AppleModal
        open={Boolean(chitTeam)}
        onClose={() => setChitTeam(null)}
        maxWidthClass="max-w-lg"
      >
        {chitTeam && (
          <>
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[19px] font-semibold text-on-surface">
                  Assign Drawn Problem Chit
                </h2>
                <p className="text-[13px] text-text-secondary">
                  {chitTeam.id} — {chitTeam.name} (Current:{' '}
                  {chitTeam.problemCode || 'Unassigned'})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setChitTeam(null)}
                aria-label="Close modal"
                className="p-2 rounded-[8px] text-text-secondary hover:text-on-surface hover:bg-white/[0.08]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-text-secondary">
                Select Problem Statement Code
              </span>
              <select
                value={selectedProblemCode}
                onChange={(e) => {
                  setSelectedProblemCode(e.target.value);
                  setConfirmReassign(false);
                  setAssignError(null);
                }}
                className="min-h-11 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
              >
                <option value="" className="bg-[#1C1C1E]">
                  — Unassigned —
                </option>
                {problemStatements.map((prob) => (
                  <option key={prob.code} value={prob.code} className="bg-[#1C1C1E]">
                    {prob.code} · {prob.title}
                    {chitUsageCount(prob) > 0
                      ? ` (used by ${chitUsageCount(prob)})`
                      : ' (free)'}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-text-secondary">
                Allocation Note / Reason
              </span>
              <input
                type="text"
                value={chitReason}
                onChange={(e) => setChitReason(e.target.value)}
                className="min-h-11 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[13.5px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
              />
            </label>

            <p className="text-[11.5px] text-text-secondary">
              Chits are reusable — assigning this code will not unassign another team.
            </p>

            {assignError && (
              <p className="text-[12.5px] text-danger">{assignError}</p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setChitTeam(null)}
                className="apple-btn-secondary min-h-10 px-4 rounded-[11px] text-[14px] font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingChit}
                onClick={handleAssignChit}
                className="apple-btn-primary min-h-10 px-5 rounded-[11px] text-[14px] font-semibold disabled:opacity-50"
              >
                {savingChit ? 'Assigning...' : 'Save Chit Assignment'}
              </button>
            </div>
          </>
        )}
      </AppleModal>

      {/* Delete Team Confirmation */}
      <AppleModal
        open={Boolean(teamToDelete)}
        onClose={() => setTeamToDelete(null)}
        maxWidthClass="max-w-md"
      >
        {teamToDelete && (
          <>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[19px] font-semibold text-on-surface">
                Delete Team?
              </h2>
              <button
                type="button"
                onClick={() => setTeamToDelete(null)}
                aria-label="Close modal"
                className="p-2 rounded-[8px] text-text-secondary hover:text-on-surface hover:bg-white/[0.08]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-[12px] bg-danger/10 border border-danger/30 p-3 flex items-start gap-2 text-danger text-[12.5px]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                This permanently deletes{' '}
                <strong>
                  {teamToDelete.id} — {teamToDelete.name}
                </strong>
                , its public card and any evaluation records for this team. This
                cannot be undone.
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTeamToDelete(null)}
                className="apple-btn-secondary min-h-10 px-4 rounded-[11px] text-[14px] font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingTeam}
                onClick={handleDeleteTeam}
                className="min-h-10 px-5 rounded-[11px] text-[14px] font-semibold bg-danger text-white hover:opacity-90 disabled:opacity-50"
              >
                {deletingTeam ? 'Deleting...' : 'Delete Team'}
              </button>
            </div>
          </>
        )}
      </AppleModal>

      {/* Quick Team Overview & Contact Details Modal */}
      <TeamOverviewModal
        team={overviewTeam}
        problem={problemStatements.find((p) => p.code === overviewTeam?.problemCode)}
        onClose={() => setOverviewTeam(null)}
        onOpenEvaluation={(team) => navigate('evaluate-r1', team.id)}
        evaluationLabel={isAdmin ? 'Open Round 1 Review' : 'Open Round 1 Evaluation'}
      />

      {/* QR Code On-Spot Registration Modal */}
      <AppleModal
        open={qrModalOpen}
        onClose={() => void handleCloseQrModal()}
        maxWidthClass="max-w-md"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[10px] bg-[#0A84FF]/15 border border-[#0A84FF]/30 flex items-center justify-center">
              <QrCode className="w-4 h-4 text-[#64D2FF]" />
            </div>
            <div>
              <h2 className="text-[18px] font-semibold text-on-surface">
                QR Code Registration
              </h2>
              <p className="text-[12px] text-text-secondary">
                Single-use on-spot intake · Next slot:{' '}
                <span className="font-mono font-semibold text-[#64D2FF]">
                  {nextTeamId}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleCloseQrModal()}
            aria-label="Close QR modal"
            className="p-2 rounded-[8px] text-text-secondary hover:text-on-surface hover:bg-white/[0.08]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {qrCreating ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-6 h-6 text-[#0A84FF] motion-safe:animate-spin" />
            <p className="text-[13.5px] text-text-secondary">
              Generating single-use QR token…
            </p>
          </div>
        ) : qrCompletedTeamId ? (
          <div className="flex flex-col items-center text-center gap-4 py-2">
            <div className="w-12 h-12 rounded-full bg-success/15 border border-success/35 flex items-center justify-center text-success">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="flex flex-col gap-1">
              <p className="text-[11.5px] font-mono uppercase tracking-wider text-success">
                Session Completed · Auto-Synced
              </p>
              <h3 className="text-[19px] font-semibold text-on-surface">
                {qrCompletedTeamId} Added to Teams
              </h3>
              {activeQrSession?.submission && (
                <p className="text-[13.5px] text-text-secondary">
                  {activeQrSession.submission.teamName} ·{' '}
                  {activeQrSession.submission.collegeName}
                </p>
              )}
            </div>

            <div className="w-full rounded-[12px] bg-white/[0.04] border border-white/[0.08] p-3 text-[12.5px] text-text-secondary">
              Problem code is unassigned. Allocate a drawn chit whenever the team reaches the desk.
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 w-full pt-1">
              {(() => {
                const syncedTeam = teams.find((t) => t.id === qrCompletedTeamId);
                return syncedTeam ? (
                  <button
                    type="button"
                    onClick={() => {
                      void handleCloseQrModal();
                      openChitModal(syncedTeam);
                    }}
                    className="apple-btn-primary inline-flex items-center gap-1.5 min-h-10 px-4 rounded-[11px] text-[13px] font-semibold"
                  >
                    <Tag className="w-3.5 h-3.5" />
                    <span>Assign Problem Chit</span>
                  </button>
                ) : null;
              })()}
              <button
                type="button"
                onClick={() => void handleRegenerateQr()}
                className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-4 rounded-[11px] text-[13px] font-medium"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Next Team QR</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCloseQrModal()}
                className="min-h-10 px-4 rounded-[11px] border border-white/[0.1] text-[13px] font-medium text-text-secondary hover:text-on-surface"
              >
                Close
              </button>
            </div>
          </div>
        ) : qrSyncing ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-6 h-6 text-success motion-safe:animate-spin" />
            <p className="text-[14px] font-medium text-on-surface">
              Submission received! Syncing team to dashboard…
            </p>
          </div>
        ) : activeQrToken ? (
          <div className="flex flex-col items-center gap-4">
            <div className="rounded-[18px] bg-white p-4 shadow-lg">
              <QRCodeSVG
                value={qrUrl}
                size={212}
                level="M"
                includeMargin={false}
              />
            </div>

            <div className="flex items-center justify-between w-full rounded-[11px] bg-white/[0.05] border border-white/[0.08] px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-[12.5px]">
                {qrRemainingSec > 0 ? (
                  <>
                    <Radio className="w-3.5 h-3.5 text-success animate-pulse shrink-0" />
                    <span className="text-on-surface font-medium">
                      Waiting for participant submission…
                    </span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5 text-warning shrink-0" />
                    <span className="text-warning font-medium">
                      QR token expired — regenerate below
                    </span>
                  </>
                )}
              </div>
              <span className="inline-flex items-center gap-1 font-mono text-[12px] text-[#64D2FF] shrink-0">
                <Clock className="w-3.5 h-3.5" />
                {String(Math.floor(qrRemainingSec / 60)).padStart(2, '0')}:
                {String(qrRemainingSec % 60).padStart(2, '0')}
              </span>
            </div>

            <div className="w-full flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={qrUrl}
                aria-label="QR Registration Link"
                className="flex-1 min-h-9 px-3 rounded-[9px] bg-white/[0.06] border border-white/[0.09] font-mono text-[11.5px] text-text-secondary focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleCopyQrUrl()}
                className="min-h-9 px-3 rounded-[9px] bg-white/[0.08] hover:bg-white/[0.12] border border-white/[0.1] text-[12px] font-medium text-on-surface inline-flex items-center gap-1.5 shrink-0"
              >
                {qrCopied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-success" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            {isLocalPreviewHost && (
              <p className="w-full rounded-[10px] bg-warning/10 border border-warning/30 px-3 py-2 text-[11.5px] text-warning">
                Note: You are viewing the private dev/local host. For phones on mobile data to scan &amp; submit, open the Admin portal from the shared public link before generating the QR.
              </p>
            )}

            <div className="flex items-center justify-between gap-2 w-full pt-1">
              <button
                type="button"
                onClick={() => void handleRegenerateQr()}
                className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-4 rounded-[11px] text-[13px] font-medium"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Regenerate QR</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCloseQrModal()}
                className="min-h-10 px-4 rounded-[11px] border border-white/[0.1] text-[13px] font-medium text-text-secondary hover:text-on-surface"
              >
                Cancel Session
              </button>
            </div>
          </div>
        ) : null}
      </AppleModal>
    </>
  );
}
