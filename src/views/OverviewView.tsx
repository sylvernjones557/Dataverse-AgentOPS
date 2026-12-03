import { isTeamEligible } from '../utils/teamEligibility';
import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileSpreadsheet,
  FileText,
  Lock,
  Play,
  Radio,
  RotateCcw,
  Search,
  ShieldCheck,
  Unlock,
  Users,
} from 'lucide-react';
import { useEvaluation } from '../context/EvaluationContext';
import { RoundPhase } from '../types/evaluation';
import {
  compareTeamIds,
  formatPercent,
  formatScore,
  getJudgeDisplayShortName,
  getTeamRound1Summary,
  getTeamRound2Summary,
  isJudgeOnline,
  isPresenceLive,
  validateRound1Completion,
  validateRound2Completion,
} from '../utils/scoring';
import { AppleModal } from '../components/AppleModal';
import {
  buildCompleteEventArchive,
  buildFinalWinnersReport,
  buildRound1MasterReport,
} from '../utils/reportExports';

export function OverviewView() {
  const {
    activeWorkspaceRole,
    matchedJudge,
    eventState,
    teams,
    judges,
    activeJudges,
    judgePresence,
    evaluations,
    auditLogs,
    navigate,
    publicConfig,
    setRoundDuration,
    startRound1,
    stopAndResetRound1,
    completeRound1,
    reopenRound1,
    startRound2,
    stopAndResetRound2,
    completeRound2,
    reopenRound2,
    publishFinalResults,
  } = useEvaluation();

  const isAdmin = activeWorkspaceRole === 'admin';
  const activeTeams = useMemo(
    () =>
      teams
        .filter(isTeamEligible)
        .sort((a, b) => compareTeamIds(a.id, b.id)),
    [teams]
  );

  // Dynamic R1 & R2 progress calculations (never hardcoded)
  const r1Validation = useMemo(
    () => validateRound1Completion(activeTeams, activeJudges, evaluations),
    [activeTeams, activeJudges, evaluations]
  );

  const r2Validation = useMemo(
    () =>
      validateRound2Completion(activeTeams, eventState, activeJudges, evaluations),
    [activeTeams, eventState, activeJudges, evaluations]
  );

  // For Judge view, compute their own scoped stats
  const judgeScopedStats = useMemo(() => {
    if (isAdmin || !matchedJudge) return null;
    const r1Teams = activeTeams;
    const r1Done = r1Teams.filter((t) =>
      evaluations.some(
        (e) =>
          e.round === 'round1' &&
          e.teamId === t.id &&
          e.judgeId === matchedJudge.id &&
          e.status === 'Submitted'
      )
    ).length;
    const shortlisted = activeTeams.filter((t) => t.shortlisted);
    const r2Done = shortlisted.filter((t) =>
      evaluations.some(
        (e) =>
          e.round === 'round2' &&
          e.teamId === t.id &&
          e.judgeId === matchedJudge.id &&
          e.status === 'Submitted'
      )
    ).length;
    return {
      r1Total: r1Teams.length,
      r1Done,
      r1Pending: Math.max(0, r1Teams.length - r1Done),
      r2Total: shortlisted.length,
      r2Done,
      r2Pending: Math.max(0, shortlisted.length - r2Done),
    };
  }, [isAdmin, matchedJudge, activeTeams, evaluations]);

  const totalTeams = activeTeams.length;
  const shortlistedTeams = activeTeams.filter((t) => t.shortlisted).length;

  const r1EvaluatedCount = isAdmin
    ? r1Validation.submittedCount
    : judgeScopedStats?.r1Done ?? 0;
  const r1ExpectedCount = isAdmin
    ? r1Validation.expectedCount
    : judgeScopedStats?.r1Total ?? 0;
  const r1PendingCount = Math.max(0, r1ExpectedCount - r1EvaluatedCount);
  const r1Pct = r1ExpectedCount > 0 ? (r1EvaluatedCount / r1ExpectedCount) * 100 : 0;

  const r2EvaluatedCount = isAdmin
    ? r2Validation.submittedCount
    : judgeScopedStats?.r2Done ?? 0;
  const r2ExpectedCount = isAdmin
    ? r2Validation.expectedCount
    : judgeScopedStats?.r2Total ?? 0;
  const r2Pct = r2ExpectedCount > 0 ? (r2EvaluatedCount / r2ExpectedCount) * 100 : 0;

  const isRound2Active =
    eventState.round2Status !== 'not_started' ||
    eventState.round1Status === 'completed';

  // Lifecycle modals state
  const [r1ModalOpen, setR1ModalOpen] = useState(false);
  const [r1OverrideChecked, setR1OverrideChecked] = useState(false);
  const [r1OverrideReason, setR1OverrideReason] = useState('');

  const [r2ModalOpen, setR2ModalOpen] = useState(false);
  const [downloadReadyKind, setDownloadReadyKind] = useState<
    'round1' | 'round2' | 'winners' | null
  >(null);
  const [reopenTarget, setReopenTarget] = useState<'round1' | 'round2' | null>(null);
  const [reopenReason, setReopenReason] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  // Time allowance state for Round 1 & Round 2
  const [r1Duration, setR1Duration] = useState<number>(publicConfig.round1DurationMinutes || 30);
  const [r2Duration, setR2Duration] = useState<number>(publicConfig.round2DurationMinutes || 45);
  const [stopConfirmTarget, setStopConfirmTarget] = useState<'round1' | 'round2' | null>(null);
  const [stopReason, setStopReason] = useState('');

  // Live timer ticker for active rounds
  const [currentMs, setCurrentMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setCurrentMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const getRemainingTimeString = (targetIso?: string) => {
    if (!targetIso) return null;
    const endMs = Date.parse(targetIso);
    if (Number.isNaN(endMs)) return null;
    const diff = Math.max(0, endMs - currentMs);
    const m = Math.floor(diff / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Judge Overview roster search/filter state
  const [judgeTeamSearch, setJudgeTeamSearch] = useState('');
  const [judgeTeamFilter, setJudgeTeamFilter] = useState<
    'all' | 'pending' | 'evaluated' | 'peer_evaluated'
  >('all');

  // Monitor current active round for live presence & judge breakdown
  const monitorRound: RoundPhase =
    eventState.round2Status === 'in_progress' ||
    (eventState.round1Status === 'completed' &&
      eventState.round2Status !== 'not_started')
      ? 'round2'
      : 'round1';

  const monitorTeams = useMemo(
    () =>
      monitorRound === 'round2'
        ? activeTeams.filter((t) => t.shortlisted)
        : activeTeams,
    [monitorRound, activeTeams]
  );

  const livePresences = useMemo(() => {
    const activeIds = new Set(activeJudges.map((j) => j.id));
    return judgePresence.filter(
      (p) =>
        activeIds.has(p.judgeId) &&
        p.round === monitorRound &&
        Boolean(p.activeTeamId) &&
        isPresenceLive(p, currentMs)
    );
  }, [judgePresence, activeJudges, monitorRound, currentMs]);

  const liveCollisions = useMemo(() => {
    const byTeam = new Map<string, string[]>();
    for (const p of livePresences) {
      if (!p.activeTeamId) continue;
      const list = byTeam.get(p.activeTeamId) ?? [];
      list.push(getJudgeDisplayShortName(p.judgeId, judges, p.shortName));
      byTeam.set(p.activeTeamId, list);
    }
    return Array.from(byTeam.entries())
      .filter(([, judgeNames]) => judgeNames.length >= 2)
      .map(([teamId, judgeNames]) => {
        const team = teams.find((t) => t.id === teamId);
        return {
          teamId,
          teamName: team?.name ?? teamId,
          judgeNames,
        };
      });
  }, [livePresences, judges, teams]);

  const judgeSummaries = useMemo(() => {
    return activeJudges.map((judge) => {
      const doneCount = monitorTeams.filter((t) =>
        evaluations.some(
          (e) =>
            e.round === monitorRound &&
            e.teamId === t.id &&
            e.judgeId === judge.id &&
            e.status === 'Submitted'
        )
      ).length;
      const draftCount = monitorTeams.filter((t) =>
        evaluations.some(
          (e) =>
            e.round === monitorRound &&
            e.teamId === t.id &&
            e.judgeId === judge.id &&
            e.status === 'Draft'
        )
      ).length;
      const liveItem = livePresences.find((p) => p.judgeId === judge.id);
      const anyPresence = judgePresence.find((p) => p.judgeId === judge.id);
      const isOnline = anyPresence ? isJudgeOnline(anyPresence, currentMs) : false;
      const isColliding = liveItem?.activeTeamId
        ? liveCollisions.some((c) => c.teamId === liveItem.activeTeamId)
        : false;
      const pendingCount = Math.max(0, monitorTeams.length - doneCount);
      const pct =
        monitorTeams.length > 0 ? (doneCount / monitorTeams.length) * 100 : 0;
      return {
        id: judge.id,
        title: judge.name,
        subtitle: `${doneCount} submitted${draftCount > 0 ? `, ${draftCount} draft` : ''} · ${pendingCount} untouched`,
        liveTeamId: liveItem?.activeTeamId ?? null,
        isOnline,
        isColliding,
        pct,
      };
    });
  }, [
    activeJudges,
    monitorTeams,
    monitorRound,
    evaluations,
    livePresences,
    liveCollisions,
  ]);

  const isRound2JudgeOpen =
    eventState.round2Status === 'in_progress' ||
    (eventState.shortlistConfirmed && eventState.round2Status !== 'completed');

  const judgeOverviewActivePhase: 'r1_open' | 'r2_open' | 'r1_locked' | 'r2_locked' | 'r1_waiting' =
    isRound2JudgeOpen
      ? 'r2_open'
      : eventState.round2Status === 'completed'
      ? 'r2_locked'
      : eventState.round1Status === 'in_progress'
      ? 'r1_open'
      : eventState.round1Status === 'completed'
      ? 'r1_locked'
      : 'r1_waiting';

  const judgeOverviewRoster = useMemo(() => {
    if (
      isAdmin ||
      !matchedJudge ||
      (judgeOverviewActivePhase !== 'r1_open' &&
        judgeOverviewActivePhase !== 'r2_open')
    ) {
      return [];
    }
    const targetRound: RoundPhase =
      judgeOverviewActivePhase === 'r2_open' ? 'round2' : 'round1';
    const baseTeams =
      targetRound === 'round2'
        ? activeTeams.filter((t) => t.shortlisted)
        : activeTeams;

    const rows = baseTeams.map((team) => {
      const summary =
        targetRound === 'round2'
          ? getTeamRound2Summary(team, eventState, activeJudges, evaluations)
          : getTeamRound1Summary(team, activeJudges, evaluations);
      const ownEval = summary.judgeRecords.find(
        (r) => r.judgeId === matchedJudge.id
      );
      const peerRecords = summary.judgeRecords.filter(
        (r) => r.judgeId !== matchedJudge.id
      );
      const activeIds = new Set(activeJudges.map((j) => j.id));
      const liveForTeam = judgePresence
        .filter(
          (p) =>
            activeIds.has(p.judgeId) &&
            p.round === targetRound &&
            p.activeTeamId === team.id &&
            p.judgeId !== matchedJudge.id &&
            isPresenceLive(p, currentMs)
        )
        .map((p) => getJudgeDisplayShortName(p.judgeId, judges, p.shortName));

      return {
        team,
        targetRound,
        ownEval,
        peerRecords,
        liveForTeam,
        ownStatus:
          ownEval?.status === 'Submitted'
            ? ('Evaluated' as const)
            : ownEval?.status === 'Draft'
            ? ('Draft' as const)
            : ('Pending' as const),
      };
    });

    const q = judgeTeamSearch.trim().toLowerCase();
    return rows.filter((row) => {
      const matchesSearch =
        !q ||
        row.team.id.toLowerCase().includes(q) ||
        row.team.name.toLowerCase().includes(q) ||
        (row.team.collegeName ?? '').toLowerCase().includes(q) ||
        (row.team.departmentName ?? '').toLowerCase().includes(q) ||
        row.team.problemCode.toLowerCase().includes(q) ||
        row.team.members.some((m) => m.toLowerCase().includes(q));
      if (!matchesSearch) return false;
      if (judgeTeamFilter === 'pending') return row.ownStatus !== 'Evaluated';
      if (judgeTeamFilter === 'evaluated') return row.ownStatus === 'Evaluated';
      if (judgeTeamFilter === 'peer_evaluated') return row.peerRecords.length > 0;
      return true;
    });
  }, [
    isAdmin,
    matchedJudge,
    judgeOverviewActivePhase,
    activeTeams,
    eventState,
    activeJudges,
    evaluations,
    judgePresence,
    currentMs,
    judges,
    judgeTeamSearch,
    judgeTeamFilter,
  ]);

  return (
    <>
      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-9 max-w-6xl w-full flex flex-col gap-6 lg:gap-8">
        {/* Greeting Header */}
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-[28px] lg:text-[34px] leading-[34px] lg:leading-[41px] tracking-[-0.025em] font-semibold text-on-surface text-balance">
              {isAdmin
                ? 'DATAVERSE — AGENTOPS Control'
                : `Welcome, ${matchedJudge?.shortName || 'Judge'}.`}
            </h1>
            <p className="text-[14px] lg:text-[15px] leading-[20px] lg:leading-[22px] text-text-secondary">
              {isAdmin
                ? `${activeJudges.length} active ${activeJudges.length === 1 ? 'judge' : 'judges'} · Open Multi-Judge Evaluation (Scores Averaged)`
                : judgeOverviewActivePhase === 'r1_open'
                ? 'We are in Round 1 (THINK-2-FLOW) now. Select any team below to evaluate.'
                : judgeOverviewActivePhase === 'r1_locked'
                ? 'Round 1 is completed and locked. Admin panel is reviewing shortlists for Round 2.'
                : judgeOverviewActivePhase === 'r2_open'
                ? 'We are in Round 2 (AGENTXEC) now. Select a shortlisted finalist below to evaluate.'
                : judgeOverviewActivePhase === 'r2_locked'
                ? 'Round 2 is completed and locked by the Admin.'
                : 'Waiting for Event Admin to start Round 1.'}
            </p>
          </div>
          {!isAdmin &&
            (judgeOverviewActivePhase === 'r1_open' ||
              judgeOverviewActivePhase === 'r2_open') &&
            publicConfig.activeRoundCountdownEndsAtIso && (
              <div className="px-3.5 py-2 rounded-[12px] bg-[#0A84FF]/15 border border-[#0A84FF]/35 flex items-center gap-2.5 shrink-0">
                <Radio className="w-3.5 h-3.5 text-[#64D2FF] shrink-0" />
                <span className="text-[12px] font-medium text-[#A5B4FC]">
                  {judgeOverviewActivePhase === 'r2_open' ? 'Round 2 Live' : 'Round 1 Live'}
                </span>
                <span className="font-mono text-[15px] font-semibold text-white tabular-nums">
                  {getRemainingTimeString(publicConfig.activeRoundCountdownEndsAtIso) ||
                    '--:--'}
                </span>
              </div>
            )}
        </section>

        {/* Judge Live Round Status / Lock Card */}
        {!isAdmin &&
          (judgeOverviewActivePhase === 'r1_locked' ||
            judgeOverviewActivePhase === 'r2_locked' ||
            judgeOverviewActivePhase === 'r1_waiting') && (
            <section
              className="apple-card rounded-[20px] p-6 lg:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-white/[0.12]"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 0% 0%, rgba(10, 132, 255, 0.14), transparent 60%)',
              }}
            >
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-[12px] bg-white/[0.06] border border-white/[0.1] flex items-center justify-center shrink-0 mt-0.5">
                  {judgeOverviewActivePhase === 'r1_waiting' ? (
                    <Clock className="w-5 h-5 text-[#64D2FF]" />
                  ) : (
                    <Lock className="w-5 h-5 text-warning" />
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <h2 className="text-[19px] font-semibold text-on-surface">
                    {judgeOverviewActivePhase === 'r1_locked'
                      ? 'Round 1 Completed — Admin Shortlisting in Progress'
                      : judgeOverviewActivePhase === 'r2_locked'
                      ? 'Round 2 Completed — Admin Finalizing Standings'
                      : 'Round 1 Not Started Yet'}
                  </h2>
                  <p className="text-[13.5px] text-text-secondary max-w-2xl leading-relaxed">
                    {judgeOverviewActivePhase === 'r1_locked'
                      ? 'All Round 1 teams are now hidden from the Judge portal while the Admin discusses results and decides which teams advance to Round 2 (AGENTXEC).'
                      : judgeOverviewActivePhase === 'r2_locked'
                      ? publicConfig.finalResultsPublished
                        ? 'Round 2 evaluations are locked and official Final Results are now published.'
                        : 'Round 2 evaluations are locked and hidden while Admin reviews and publishes final results.'
                      : 'Teams and evaluation rubrics will appear here automatically once Admin clicks Start Round 1.'}
                  </p>
                </div>
              </div>
              {judgeOverviewActivePhase === 'r2_locked' &&
                publicConfig.finalResultsPublished && (
                  <button
                    type="button"
                    onClick={() => navigate('final-results')}
                    className="apple-btn-primary min-h-10 px-4 rounded-[11px] text-[13.5px] font-semibold whitespace-nowrap shrink-0"
                  >
                    View Final Results
                  </button>
                )}
            </section>
          )}

        {/* Summary Metrics */}
        <section
          aria-label="Evaluation summary metrics"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4"
        >
          <article className="apple-card rounded-[18px] p-4 lg:p-5 flex flex-col gap-2">
            <header className="flex items-center justify-between">
              <h2 className="text-[12px] font-medium text-text-secondary">
                {isAdmin
                  ? 'Active Teams'
                  : isRound2Active
                  ? 'R2 Finalists'
                  : 'Round 1 Teams'}
              </h2>
              <span className="hidden sm:flex w-7 h-7 rounded-[8px] bg-white/[0.06] border border-white/[0.08] items-center justify-center">
                <Users className="w-[15px] h-[15px] text-text-secondary" />
              </span>
            </header>
            <p className="text-[26px] lg:text-[34px] leading-[32px] lg:leading-[40px] tracking-[-0.025em] font-semibold text-on-surface tabular-nums">
              {isAdmin
                ? totalTeams
                : isRound2Active
                ? shortlistedTeams
                : judgeOverviewActivePhase === 'r1_locked'
                ? 'Locked'
                : totalTeams}
            </p>
            <p className="hidden sm:block text-[13px] text-text-secondary">
              {isAdmin
                ? `${activeJudges.length} active ${activeJudges.length === 1 ? 'judge' : 'judges'}`
                : `${matchedJudge?.name || 'Judge Portal'} · Active Seat`}
            </p>
          </article>

          <article className="apple-card rounded-[18px] p-4 lg:p-5 flex flex-col gap-2">
            <header className="flex items-center justify-between">
              <h2 className="text-[12px] font-medium text-text-secondary">
                {isRound2Active && !isAdmin
                  ? 'R2 Done by You'
                  : isAdmin
                  ? 'R1 Evaluations Done'
                  : 'R1 Done by You'}
              </h2>
              <span className="hidden sm:flex w-7 h-7 rounded-[8px] bg-success/15 border border-success/25 items-center justify-center">
                <CheckCircle2 className="w-[15px] h-[15px] text-success" />
              </span>
            </header>
            <p className="text-[26px] lg:text-[34px] leading-[32px] lg:leading-[40px] tracking-[-0.025em] font-semibold text-success sm:text-on-surface tabular-nums">
              {isRound2Active && !isAdmin ? r2EvaluatedCount : r1EvaluatedCount}{' '}
              <span className="text-[15px] text-text-secondary font-normal">
                / {isRound2Active && !isAdmin ? r2ExpectedCount : r1ExpectedCount}
              </span>
            </p>
            <p className="hidden sm:block text-[13px] text-success tabular-nums font-medium">
              {formatPercent(isRound2Active && !isAdmin ? r2Pct : r1Pct)} complete
            </p>
          </article>

          <article className="apple-card rounded-[18px] p-4 lg:p-5 flex flex-col gap-2">
            <header className="flex items-center justify-between">
              <h2 className="text-[12px] font-medium text-text-secondary">
                {isRound2Active && !isAdmin
                  ? 'R2 Pending (You)'
                  : isAdmin
                  ? 'R1 Pending'
                  : 'R1 Pending (You)'}
              </h2>
              <span className="hidden sm:flex w-7 h-7 rounded-[8px] bg-warning/15 border border-warning/25 items-center justify-center">
                <Clock className="w-[15px] h-[15px] text-warning" />
              </span>
            </header>
            <p className="text-[26px] lg:text-[34px] leading-[32px] lg:leading-[40px] tracking-[-0.025em] font-semibold text-warning sm:text-on-surface tabular-nums">
              {isRound2Active && !isAdmin
                ? Math.max(0, r2ExpectedCount - r2EvaluatedCount)
                : r1PendingCount}
            </p>
            <p className="hidden sm:block text-[13px] text-warning tabular-nums font-medium">
              {(isRound2Active && !isAdmin
                ? Math.max(0, r2ExpectedCount - r2EvaluatedCount)
                : r1PendingCount) === 0
                ? 'All submitted'
                : 'Awaiting your marks'}
            </p>
          </article>

          <article className="apple-card rounded-[18px] p-4 lg:p-5 flex flex-col gap-2">
            <header className="flex items-center justify-between">
              <h2 className="text-[12px] font-medium text-text-secondary">
                Shortlisted Teams
              </h2>
              <span className="hidden sm:flex w-7 h-7 rounded-[8px] bg-[#0A84FF]/15 border border-[#0A84FF]/25 items-center justify-center">
                <ShieldCheck className="w-[15px] h-[15px] text-[#0A84FF]" />
              </span>
            </header>
            <p className="text-[26px] lg:text-[34px] leading-[32px] lg:leading-[40px] tracking-[-0.025em] font-semibold text-[#0A84FF] sm:text-on-surface tabular-nums">
              {shortlistedTeams}
            </p>
            <p className="hidden sm:block text-[13px] text-text-secondary">
              {eventState.shortlistConfirmed ? 'Shortlist confirmed' : 'Round 2 finalists'}
            </p>
          </article>
        </section>

        {/* Judge Interactive Team Roster (Only during active Round 1 or active Round 2) */}
        {!isAdmin &&
          (judgeOverviewActivePhase === 'r1_open' ||
            judgeOverviewActivePhase === 'r2_open') && (
            <section className="flex flex-col gap-4">
              <div className="apple-card rounded-[18px] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <h2 className="text-[18px] font-semibold text-on-surface tracking-[-0.015em]">
                    {judgeOverviewActivePhase === 'r2_open'
                      ? 'Round 2 Shortlisted Teams — Click to Evaluate'
                      : 'Round 1 Teams — Click to Evaluate'}
                  </h2>
                  <p className="text-[12.5px] text-text-secondary mt-0.5">
                    Pick any team below. Submitting marks automatically returns you here so you can see updated Evaluated vs Pending status.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="relative flex items-center sm:w-56">
                    <Search className="w-4 h-4 text-[#98989D] absolute left-3 pointer-events-none" />
                    <input
                      type="search"
                      value={judgeTeamSearch}
                      onChange={(e) => setJudgeTeamSearch(e.target.value)}
                      placeholder="Search ID, team, college..."
                      aria-label="Search teams on overview"
                      className="w-full min-h-9 pl-9 pr-3 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[13px] placeholder:text-[#98989D] focus:border-[#0A84FF] focus:outline-none"
                    />
                  </div>
                  <div
                    className="flex items-center overflow-x-auto no-scrollbar bg-white/[0.07] border border-white/[0.06] rounded-[9px] p-[2.5px]"
                    role="group"
                    aria-label="Filter teams by your evaluation status"
                  >
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'pending', label: 'Pending' },
                        { id: 'evaluated', label: 'Evaluated' },
                        { id: 'peer_evaluated', label: 'Peer Done' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setJudgeTeamFilter(tab.id)}
                        className={`px-2.5 py-1 rounded-[7px] text-[12px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                          judgeTeamFilter === tab.id
                            ? 'bg-[#3A3A3C] text-white shadow'
                            : 'text-text-secondary hover:text-on-surface'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {judgeOverviewRoster.length === 0 ? (
                <div className="apple-card rounded-[18px] p-8 text-center text-[14px] text-text-secondary">
                  {activeTeams.length === 0
                    ? 'No eligible teams are assigned to your judge login yet. Ask the Event Admin to confirm approved teams in Teams & Chits.'
                    : judgeOverviewActivePhase === 'r2_open' && shortlistedTeams === 0
                    ? 'No shortlisted finalists are available for Round 2 yet.'
                    : 'No teams match your current filter.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {judgeOverviewRoster.map(
                    ({
                      team,
                      targetRound,
                      ownEval,
                      peerRecords,
                      liveForTeam,
                      ownStatus,
                    }) => (
                      <button
                        key={team.id}
                        type="button"
                        onClick={() =>
                          navigate(
                            targetRound === 'round2' ? 'agentxec' : 'evaluate-r1',
                            team.id
                          )
                        }
                        className={`apple-card rounded-[18px] p-4 lg:p-5 text-left flex flex-col justify-between gap-3.5 hover:bg-[#2C2C2E]/85 hover:border-white/[0.2] transition-all ${
                          liveForTeam.length > 0 ? 'border-warning/40' : ''
                        }`}
                      >
                        <div className="flex flex-col gap-2 w-full">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[12.5px] font-semibold text-[#0A84FF]">
                                  {team.id}
                                </span>
                                <span className="font-mono text-[11px] text-text-secondary bg-white/[0.06] px-2 py-0.5 rounded-[6px] border border-white/[0.08]">
                                  {team.problemCode || 'No Chit'}
                                </span>
                              </div>
                              <h3 className="text-[16.5px] font-semibold text-on-surface truncate mt-1">
                                {team.name}
                              </h3>
                            </div>
                            <span
                              className={`text-[11.5px] font-semibold px-2.5 py-1 rounded-[8px] border shrink-0 ${
                                ownStatus === 'Evaluated'
                                  ? 'bg-success/15 border-success/30 text-success'
                                  : ownStatus === 'Draft'
                                  ? 'bg-[#0A84FF]/15 border-[#0A84FF]/30 text-[#64D2FF]'
                                  : 'bg-warning/15 border-warning/30 text-warning'
                              }`}
                            >
                              {ownStatus === 'Evaluated'
                                ? 'Evaluated'
                                : ownStatus === 'Draft'
                                ? 'Draft'
                                : 'Pending'}
                            </span>
                          </div>

                          {(team.collegeName || team.departmentName) && (
                            <p className="text-[12px] text-[#98989D] truncate">
                              {team.collegeName}
                              {team.departmentName ? ` · ${team.departmentName}` : ''}
                            </p>
                          )}
                          <p className="text-[13px] text-text-secondary truncate">
                            {team.members.join(', ')}
                          </p>

                          {liveForTeam.length > 0 && (
                            <div className="inline-flex items-center gap-1.5 w-fit px-2.5 py-1 rounded-[8px] border border-warning/40 bg-warning/15 text-warning text-[11px] font-semibold">
                              <Radio className="w-3 h-3 animate-pulse shrink-0" />
                              <span>{liveForTeam.join(', ')} evaluating live</span>
                            </div>
                          )}

                          {peerRecords.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {peerRecords.map((rec) => (
                                <span
                                  key={rec.judgeId}
                                  className="text-[11px] font-medium px-2 py-0.5 rounded-[6px] border border-white/[0.09] bg-white/[0.05] text-text-secondary tabular-nums"
                                >
                                  Already Evaluated ·{' '}
                                  {getJudgeDisplayShortName(
                                    rec.judgeId,
                                    judges,
                                    rec.judgeShortName
                                  )}
                                  :{' '}
                                  <span className="text-on-surface font-semibold">
                                    {formatScore(rec.total)}
                                  </span>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="pt-2.5 border-t border-white/[0.08] flex items-center justify-between w-full">
                          <span className="text-[12px] text-text-secondary">
                            {ownEval
                              ? 'Click to inspect / update'
                              : 'Click to evaluate'}
                          </span>
                          <span className="text-[16px] font-semibold text-on-surface tabular-nums">
                            {ownEval ? `${formatScore(ownEval.total)} / 50` : '— / 50'}
                          </span>
                        </div>
                      </button>
                    )
                  )}
                </div>
              )}
            </section>
          )}

        {/* Live Judge Collision Alert Banner (Admin) */}
        {isAdmin && liveCollisions.length > 0 && (
          <section className="apple-card rounded-[18px] p-4 border border-warning/40 bg-warning/10 flex flex-col gap-2">
            <div className="flex items-center gap-2 text-[13.5px] font-semibold text-warning">
              <Radio className="w-4 h-4 animate-pulse shrink-0" />
              <span>
                Live {monitorRound === 'round2' ? 'Round 2' : 'Round 1'} Judge Collision Alert ({liveCollisions.length}{' '}
                {liveCollisions.length === 1 ? 'Team' : 'Teams'})
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {liveCollisions.map((col) => (
                <button
                  key={col.teamId}
                  type="button"
                  onClick={() =>
                    navigate(
                      monitorRound === 'round2' ? 'agentxec' : 'evaluate-r1',
                      col.teamId
                    )
                  }
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[10px] bg-black/30 border border-warning/35 text-[12.5px] text-on-surface hover:border-warning"
                >
                  <span className="font-mono font-semibold text-warning">
                    {col.teamId}
                  </span>
                  <span className="text-text-secondary">({col.teamName})</span>
                  <span className="text-warning font-medium">
                    · {col.judgeNames.join(' & ')} live now
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Admin Round Lifecycle Controls */}
        {isAdmin && (
          <section className="apple-card rounded-[20px] p-5 lg:p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
              <div>
                <h2 className="text-[18px] font-semibold text-on-surface tracking-[-0.015em]">
                  Round Lifecycle &amp; Locking Controls
                </h2>
                <p className="text-[13px] text-text-secondary mt-0.5">
                  Start, validate, lock, or reopen rounds. Completed rounds automatically lock judge editing.
                </p>
              </div>
              {eventState.round2ScoringMode === 'single_judge_exception' && (
                <span className="inline-flex items-center gap-1.5 text-warning text-[12.5px] font-medium">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  R2 Single-Judge Exception Active
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/[0.08]">
              {/* Round 1 Control */}
              <div className="py-3 first:pt-0 last:pb-0 md:py-0 md:pr-5 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[12px] font-medium text-text-secondary">
                      Round 1 · THINK-2-FLOW
                    </p>
                    <p className="text-[15.5px] font-semibold text-on-surface mt-0.5">
                      {eventState.round1Status === 'not_started'
                        ? 'Not Started'
                        : eventState.round1Status === 'in_progress'
                        ? 'In Progress'
                        : 'Completed & Locked'}
                    </p>
                  </div>
                  {eventState.round1Status === 'completed' ? (
                    <Lock className="w-4 h-4 text-success shrink-0" />
                  ) : null}
                </div>

                {/* Round 1 Time Allowance Selection (When not started) */}
                {eventState.round1Status === 'not_started' && (
                  <div className="flex flex-col gap-1.5 pt-1">
                    <div className="flex items-center justify-between text-[11px] text-text-secondary">
                      <span>Time Allowance:</span>
                      <span className="font-mono text-white font-medium">{r1Duration} mins</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {[15, 30, 45, 60].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => {
                            setR1Duration(mins);
                            void setRoundDuration('round1', mins);
                          }}
                          className={`py-1 text-[11px] font-mono rounded-[6px] border transition-colors ${
                            r1Duration === mins
                              ? 'bg-white text-black font-semibold border-white'
                              : 'bg-white/[0.04] text-text-secondary hover:text-white border-white/[0.08]'
                          }`}
                        >
                          {mins}m
                        </button>
                      ))}
                    </div>
                    <label className="flex items-center gap-2 text-[11px] text-text-secondary">
                      <span>Custom:</span>
                      <input
                        type="number"
                        min={1}
                        max={360}
                        value={r1Duration}
                        onChange={(e) => setR1Duration(Number(e.target.value))}
                        onBlur={() => void setRoundDuration('round1', r1Duration)}
                        className="w-20 min-h-8 px-2 rounded-[6px] bg-white/[0.07] border border-white/[0.09] text-[11px] font-mono text-white focus:border-[#0A84FF] focus:outline-none"
                      />
                      <span>mins (1–360)</span>
                    </label>
                  </div>
                )}

                {/* Live Ticking Countdown Pill (When in progress) */}
                {eventState.round1Status === 'in_progress' && (
                  <div className="p-2 rounded-[8px] bg-[#818CF8]/10 border border-[#818CF8]/30 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[#A5B4FC] font-mono">
                      <span className="w-2 h-2 rounded-full bg-[#818CF8] animate-pulse" />
                      Live Countdown
                    </span>
                    <span className="font-mono text-[15px] font-semibold text-white tabular-nums">
                      {getRemainingTimeString(publicConfig.activeRoundCountdownEndsAtIso) || `${r1Duration}:00`}
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  {eventState.round1Status === 'not_started' && (
                    <button
                      type="button"
                      disabled={busyAction || activeTeams.length === 0}
                      onClick={() => startRound1(r1Duration)}
                      className="apple-btn-primary inline-flex items-center gap-1.5 min-h-10 px-4 rounded-[10px] text-[13px] font-semibold disabled:opacity-45 whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Start Round 1 ({r1Duration}m)</span>
                    </button>
                  )}
                  {eventState.round1Status === 'in_progress' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setR1OverrideChecked(false);
                          setR1OverrideReason('');
                          setR1ModalOpen(true);
                        }}
                        className="apple-btn-primary inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-[10px] text-[13px] font-semibold whitespace-nowrap"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Complete Round 1</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setStopReason('');
                          setStopConfirmTarget('round1');
                        }}
                        className="inline-flex items-center gap-1.5 min-h-10 px-3 rounded-[10px] text-[12px] font-medium text-danger hover:bg-danger/10 border border-danger/30 transition-colors whitespace-nowrap"
                        title="Stop & Reset Round 1 back to the beginning"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Stop &amp; Reset</span>
                      </button>
                    </>
                  )}
                  {eventState.round1Status === 'completed' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setReopenReason('');
                          setReopenTarget('round1');
                        }}
                        className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-[10px] text-[13px] font-medium whitespace-nowrap"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        <span>Reopen R1</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setStopReason('');
                          setStopConfirmTarget('round1');
                        }}
                        className="inline-flex items-center gap-1 min-h-10 px-2.5 rounded-[10px] text-[11.5px] font-medium text-danger/80 hover:text-danger hover:bg-danger/10 border border-danger/20 transition-colors whitespace-nowrap"
                        title="Reset event back to initial start"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset All</span>
                      </button>
                    </div>
                  )}
                </div>

                {(eventState.round1Status === 'completed' ||
                  r1Validation.submittedCount > 0) &&
                  activeTeams.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/[0.06]">
                      <span className="text-[11px] font-medium text-text-secondary mr-1">
                        Download Data:
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          buildRound1MasterReport({
                            teams,
                            activeJudges,
                            allJudges: judges,
                            evaluations,
                            eventState,
                          }).downloadExcel()
                        }
                        className="apple-btn-secondary inline-flex items-center gap-1 min-h-8 px-2.5 rounded-[8px] text-[11.5px] font-medium whitespace-nowrap"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-success" />
                        <span>Excel (.xlsx)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          buildRound1MasterReport({
                            teams,
                            activeJudges,
                            allJudges: judges,
                            evaluations,
                            eventState,
                          }).downloadPdf()
                        }
                        className="apple-btn-secondary inline-flex items-center gap-1 min-h-8 px-2.5 rounded-[8px] text-[11.5px] font-medium whitespace-nowrap"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#64D2FF]" />
                        <span>PDF (.pdf)</span>
                      </button>
                    </div>
                  )}
              </div>

              {/* Round 2 Control */}
              <div className="py-3 md:py-0 md:px-5 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[12px] font-medium text-text-secondary">
                      Round 2 · AGENTXEC
                    </p>
                    <p className="text-[15.5px] font-semibold text-on-surface mt-0.5">
                      {eventState.round2Status === 'not_started'
                        ? 'Not Started'
                        : eventState.round2Status === 'in_progress'
                        ? 'In Progress'
                        : 'Completed & Locked'}
                    </p>
                  </div>
                  {eventState.round2Status === 'completed' ? (
                    <Lock className="w-4 h-4 text-success shrink-0" />
                  ) : null}
                </div>

                {/* Round 2 Time Allowance Selection (When not started) */}
                {eventState.round2Status === 'not_started' && (
                  <div className="flex flex-col gap-1.5 pt-1">
                    <div className="flex items-center justify-between text-[11px] text-text-secondary">
                      <span>Time Allowance:</span>
                      <span className="font-mono text-white font-medium">{r2Duration} mins</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {[20, 30, 45, 60].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => {
                            setR2Duration(mins);
                            void setRoundDuration('round2', mins);
                          }}
                          className={`py-1 text-[11px] font-mono rounded-[6px] border transition-colors ${
                            r2Duration === mins
                              ? 'bg-white text-black font-semibold border-white'
                              : 'bg-white/[0.04] text-text-secondary hover:text-white border-white/[0.08]'
                          }`}
                        >
                          {mins}m
                        </button>
                      ))}
                    </div>
                    <label className="flex items-center gap-2 text-[11px] text-text-secondary">
                      <span>Custom:</span>
                      <input
                        type="number"
                        min={1}
                        max={360}
                        value={r2Duration}
                        onChange={(e) => setR2Duration(Number(e.target.value))}
                        onBlur={() => void setRoundDuration('round2', r2Duration)}
                        className="w-20 min-h-8 px-2 rounded-[6px] bg-white/[0.07] border border-white/[0.09] text-[11px] font-mono text-white focus:border-[#0A84FF] focus:outline-none"
                      />
                      <span>mins (1–360)</span>
                    </label>
                  </div>
                )}

                {/* Live Ticking Countdown Pill (When in progress) */}
                {eventState.round2Status === 'in_progress' && (
                  <div className="p-2 rounded-[8px] bg-[#818CF8]/10 border border-[#818CF8]/30 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[#A5B4FC] font-mono">
                      <span className="w-2 h-2 rounded-full bg-[#818CF8] animate-pulse" />
                      Live Countdown
                    </span>
                    <span className="font-mono text-[15px] font-semibold text-white tabular-nums">
                      {getRemainingTimeString(publicConfig.activeRoundCountdownEndsAtIso) || `${r2Duration}:00`}
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  {eventState.round2Status === 'not_started' && (
                    <button
                      type="button"
                      disabled={
                        busyAction ||
                        eventState.round1Status !== 'completed' ||
                        shortlistedTeams === 0
                      }
                      onClick={() => startRound2(r2Duration)}
                      className="apple-btn-primary inline-flex items-center gap-1.5 min-h-10 px-4 rounded-[10px] text-[13px] font-semibold disabled:opacity-45 whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Start Round 2 ({r2Duration}m)</span>
                    </button>
                  )}
                  {(eventState.round2Status === 'in_progress' ||
                    (eventState.shortlistConfirmed &&
                      eventState.round2Status === 'not_started' &&
                      shortlistedTeams > 0)) && (
                    <>
                      <button
                        type="button"
                        onClick={() => setR2ModalOpen(true)}
                        className="apple-btn-primary inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-[10px] text-[13px] font-semibold whitespace-nowrap"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Complete Round 2</span>
                      </button>
                      {eventState.round2Status === 'in_progress' && (
                        <button
                          type="button"
                          onClick={() => {
                            setStopReason('');
                            setStopConfirmTarget('round2');
                          }}
                          className="inline-flex items-center gap-1.5 min-h-10 px-3 rounded-[10px] text-[12px] font-medium text-danger hover:bg-danger/10 border border-danger/30 transition-colors whitespace-nowrap"
                          title="Stop Round 2 and return to Round 1 ending"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Stop Round 2</span>
                        </button>
                      )}
                    </>
                  )}
                  {eventState.round2Status === 'completed' && (
                    <button
                      type="button"
                      onClick={() => {
                        setReopenReason('');
                        setReopenTarget('round2');
                      }}
                      className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-4 rounded-[10px] text-[13px] font-medium whitespace-nowrap"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      <span>Reopen Round 2</span>
                    </button>
                  )}
                </div>

                {(eventState.round2Status === 'completed' ||
                  r2Validation.submittedCount > 0) &&
                  shortlistedTeams > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/[0.06]">
                      <span className="text-[11px] font-medium text-text-secondary mr-1">
                        Download Data:
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          buildCompleteEventArchive({
                            teams,
                            activeJudges,
                            allJudges: judges,
                            evaluations,
                            eventState,
                          }).downloadExcel()
                        }
                        className="apple-btn-secondary inline-flex items-center gap-1 min-h-8 px-2.5 rounded-[8px] text-[11.5px] font-medium whitespace-nowrap"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-success" />
                        <span>Excel (.xlsx)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          buildCompleteEventArchive({
                            teams,
                            activeJudges,
                            allJudges: judges,
                            evaluations,
                            eventState,
                          }).downloadPdf()
                        }
                        className="apple-btn-secondary inline-flex items-center gap-1 min-h-8 px-2.5 rounded-[8px] text-[11.5px] font-medium whitespace-nowrap"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#64D2FF]" />
                        <span>PDF (.pdf)</span>
                      </button>
                    </div>
                  )}
              </div>

              {/* Publish Results */}
              <div className="py-3 last:pb-0 md:py-0 md:pl-5 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[12px] font-medium text-text-secondary">
                      Public Leaderboard
                    </p>
                    <p className="text-[15.5px] font-semibold text-on-surface mt-0.5">
                      {eventState.finalResultsPublished
                        ? 'Published Live'
                        : 'Awaiting Round 2 Completion'}
                    </p>
                  </div>
                  <Award
                    className={`w-4 h-4 shrink-0 ${
                      eventState.finalResultsPublished
                        ? 'text-success'
                        : 'text-text-secondary'
                    }`}
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyAction || eventState.round2Status !== 'completed'}
                    onClick={async () => {
                      setBusyAction(true);
                      try {
                        await publishFinalResults();
                        setDownloadReadyKind('winners');
                      } finally {
                        setBusyAction(false);
                      }
                    }}
                    className="apple-btn-primary inline-flex items-center gap-1.5 min-h-10 px-4 rounded-[10px] text-[13px] font-semibold disabled:opacity-45 whitespace-nowrap"
                  >
                    <Award className="w-3.5 h-3.5" />
                    <span>
                      {eventState.finalResultsPublished
                        ? 'Republish Results'
                        : 'Publish Final Results'}
                    </span>
                  </button>
                </div>

                {(eventState.round2Status === 'completed' ||
                  eventState.finalResultsPublished) &&
                  shortlistedTeams > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/[0.06]">
                      <span className="text-[11px] font-medium text-text-secondary mr-1">
                        Download Data:
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          buildFinalWinnersReport({
                            teams,
                            activeJudges,
                            allJudges: judges,
                            evaluations,
                            eventState,
                          }).downloadExcel()
                        }
                        className="apple-btn-secondary inline-flex items-center gap-1 min-h-8 px-2.5 rounded-[8px] text-[11.5px] font-medium whitespace-nowrap"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-success" />
                        <span>Excel (.xlsx)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          buildFinalWinnersReport({
                            teams,
                            activeJudges,
                            allJudges: judges,
                            evaluations,
                            eventState,
                          }).downloadPdf()
                        }
                        className="apple-btn-secondary inline-flex items-center gap-1 min-h-8 px-2.5 rounded-[8px] text-[11.5px] font-medium whitespace-nowrap"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#64D2FF]" />
                        <span>PDF (.pdf)</span>
                      </button>
                    </div>
                  )}
              </div>
            </div>
          </section>
        )}

        {/* Current Round & Quick Actions */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
          <article
            className="lg:col-span-2 apple-card rounded-[20px] p-5 lg:p-6 flex flex-col justify-between gap-6"
            style={{
              backgroundImage:
                'radial-gradient(circle at 0% 0%, rgba(10, 132, 255, 0.14), transparent 60%)',
            }}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[12px] font-medium text-text-secondary">
                  Current Phase
                </p>
                <h2 className="text-[19px] lg:text-[21px] leading-[24px] lg:leading-[27px] tracking-[-0.015em] font-semibold text-on-surface mt-1">
                  {isRound2Active ? 'Round 2 — AGENTXEC' : 'Round 1 — THINK-2-FLOW'}
                </h2>
              </div>
              <span
                role="status"
                className={`shrink-0 inline-flex items-center gap-1.5 text-[13px] font-semibold ${
                  isRound2Active ? 'text-[#64D2FF]' : 'text-success'
                }`}
              >
                {isRound2Active ? (
                  eventState.round2Status === 'completed' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <Clock className="w-4 h-4 shrink-0" />
                  )
                ) : eventState.round1Status === 'completed' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <Clock className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {isRound2Active
                    ? eventState.round2Status === 'completed'
                      ? 'Completed'
                      : eventState.round2Status === 'in_progress'
                      ? 'In Progress'
                      : 'Ready'
                    : eventState.round1Status === 'completed'
                    ? 'Completed'
                    : eventState.round1Status === 'in_progress'
                    ? 'In Progress'
                    : 'Not Started'}
                </span>
              </span>
            </div>

            <div className="flex flex-col gap-2.5">
              <div className="flex items-baseline justify-between">
                <span className="text-[14px] text-text-secondary">
                  Overall evaluation completion
                </span>
                <span className="text-[20px] font-semibold text-on-surface tabular-nums tracking-[-0.01em]">
                  {formatPercent(isRound2Active ? r2Pct : r1Pct)}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#007AFF] to-[#64D2FF] rounded-full transition-all duration-300"
                  style={{
                    width: `${isRound2Active ? r2Pct : r1Pct}%`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between pt-0.5">
                <span className="text-[12px] font-medium text-text-secondary tabular-nums">
                  {isRound2Active
                    ? isAdmin
                      ? `${r2EvaluatedCount} of ${r2ExpectedCount} finalists covered · ${r2Validation.totalJudgeSubmissions ?? 0} total judge marks`
                      : `${r2EvaluatedCount} of ${r2ExpectedCount} finalists evaluated by you`
                    : isAdmin
                    ? `${r1EvaluatedCount} of ${r1ExpectedCount} teams covered · ${r1Validation.totalJudgeSubmissions ?? 0} total judge marks`
                    : `${r1EvaluatedCount} of ${r1ExpectedCount} teams evaluated by you`}
                </span>
                <span className="text-[12px] font-medium text-text-secondary">
                  {isRound2Active ? 'Combined max: 100 pts' : 'Max score: 50 pts'}
                </span>
              </div>
            </div>
          </article>

          {/* Quick Actions */}
          <article className="apple-card rounded-[20px] p-5 lg:p-6 flex flex-col gap-3.5">
            <h2 className="text-[19px] tracking-[-0.015em] font-semibold text-on-surface">
              Quick Actions
            </h2>
            <div className="rounded-[12px] bg-white/[0.04] border border-white/[0.07] divide-y divide-white/[0.07] overflow-hidden">
              <button
                type="button"
                onClick={() => navigate('teams')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 text-on-surface hover:bg-white/[0.06] transition-colors text-left"
              >
                <span className="text-[14px] font-medium">
                  {isAdmin ? 'Teams & Chit Allocation' : 'Evaluate Round 1 Teams'}
                </span>
                <ChevronRight className="w-4 h-4 text-[#8E8E93]" />
              </button>
              <button
                type="button"
                onClick={() => navigate('progress')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 text-on-surface hover:bg-white/[0.06] transition-colors text-left"
              >
                <span className="text-[14px] font-medium">Evaluation Progress</span>
                <ChevronRight className="w-4 h-4 text-[#8E8E93]" />
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate(
                    isAdmin
                      ? isRound2Active
                        ? 'final-results'
                        : 'shortlisting'
                      : 'agentxec'
                  )
                }
                className="w-full flex items-center justify-between px-3.5 py-2.5 text-on-surface hover:bg-white/[0.06] transition-colors text-left"
              >
                <span className="text-[14px] font-medium">
                  {isAdmin
                    ? isRound2Active
                      ? 'Final Results'
                      : 'Shortlisting Review'
                    : 'Round 2 AGENTXEC'}
                </span>
                <ChevronRight className="w-4 h-4 text-[#8E8E93]" />
              </button>
            </div>
          </article>
        </section>

        {/* Judge Activity & Admin Audit Activity */}
        {isAdmin && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            <article className="apple-card rounded-[20px] p-5 lg:p-6 flex flex-col gap-3">
              <header className="flex items-center justify-between">
                <h2 className="text-[19px] tracking-[-0.015em] font-semibold text-on-surface">
                  Judge Activity &amp; Progress ({monitorRound === 'round2' ? 'Round 2' : 'Round 1'})
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('progress')}
                  className="text-[13px] font-medium text-[#0A84FF] hover:opacity-80"
                >
                  View All
                </button>
              </header>
              <div className="divide-y divide-white/[0.08]">
                {judgeSummaries.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate('progress')}
                    className="group w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-white/[0.04] rounded-[10px] px-2 -mx-2 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[14px] font-medium text-on-surface">
                          {item.title}
                        </p>
                        {item.liveTeamId ? (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] text-[10.5px] font-semibold border ${
                              item.isColliding
                                ? 'border-warning/40 bg-warning/15 text-warning'
                                : 'border-[#64D2FF]/35 bg-[#64D2FF]/10 text-[#64D2FF]'
                            }`}
                          >
                            <Radio className="w-2.5 h-2.5 animate-pulse" />
                            {item.isColliding
                              ? `Collision on ${item.liveTeamId}`
                              : `Live: ${item.liveTeamId}`}
                          </span>
                        ) : item.isOnline ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] text-[10.5px] font-semibold border border-success/35 bg-success/10 text-success">
                            <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
                            Online
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] text-[10.5px] font-medium border border-white/[0.1] bg-white/[0.04] text-text-secondary">
                            Offline
                          </span>
                        )}
                      </div>
                      <p className="text-[13px] text-text-secondary tabular-nums mt-0.5">
                        {item.subtitle}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-[14px] font-semibold tabular-nums ${
                          item.pct === 100 ? 'text-success' : 'text-warning'
                        }`}
                      >
                        {formatPercent(item.pct)}
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#8E8E93] opacity-60 group-hover:opacity-100" />
                    </div>
                  </button>
                ))}
              </div>
            </article>

            <article className="apple-card rounded-[20px] p-5 lg:p-6 flex flex-col gap-3">
              <header className="flex items-center justify-between">
                <h2 className="text-[19px] tracking-[-0.015em] font-semibold text-on-surface">
                  Recent Audit Events
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('settings')}
                  className="text-[13px] font-medium text-[#0A84FF] hover:opacity-80"
                >
                  Full Log
                </button>
              </header>
              {auditLogs.length === 0 ? (
                <p className="text-[13px] text-text-secondary py-4">
                  Governance events will appear here when rounds start, lock, or change mode.
                </p>
              ) : (
                <div className="divide-y divide-white/[0.08]">
                  {auditLogs.slice(0, 5).map((act) => (
                    <div
                      key={act.id}
                      className="py-3 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-[12px] font-semibold text-[#64D2FF] truncate">
                          {act.action}
                        </p>
                        <p className="text-[13.5px] text-on-surface truncate">
                          {act.reason}
                        </p>
                      </div>
                      <span className="text-[11.5px] text-text-secondary shrink-0">
                        {act.actorEmail}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </article>
          </section>
        )}
      </main>

      {/* Complete Round 1 Confirmation + Validation + Override Modal */}
      <AppleModal
        open={r1ModalOpen}
        onClose={() => setR1ModalOpen(false)}
        maxWidthClass="max-w-lg"
      >
        <h2 className="text-[19px] font-semibold text-on-surface">
          Complete &amp; Lock Round 1 (THINK-2-FLOW)?
        </h2>
        <p className="text-[13.5px] text-text-secondary">
          Teams covered (at least 1 judge submitted):{' '}
          <span className="font-semibold text-on-surface tabular-nums">
            {r1Validation.submittedCount} / {r1Validation.expectedCount}
          </span>{' '}
          ({r1Validation.totalJudgeSubmissions ?? 0} total judge marks). Once
          completed, Judge Round 1 editing is disabled while preserving all marks and remarks.
        </p>

        {!r1Validation.valid && (
          <div className="rounded-[14px] bg-warning/10 border border-warning/30 p-3.5 flex flex-col gap-2.5">
            <p className="text-[13px] font-semibold text-warning">
              {r1Validation.missing.length} Team(s) Without Any Submitted Evaluation — Normal Completion Blocked
            </p>
            <div className="max-h-32 overflow-y-auto text-[12px] text-text-secondary space-y-1 font-mono">
              {r1Validation.missing.map((m) => (
                <div key={`${m.teamId}-${m.judgeId}`}>
                  {m.teamId} ({m.teamName}) · Needs {m.judgeName}
                </div>
              ))}
            </div>

            <label className="flex items-start gap-2 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={r1OverrideChecked}
                onChange={(e) => setR1OverrideChecked(e.target.checked)}
                className="mt-0.5 accent-[#FF9F0A]"
              />
              <span className="text-[12.5px] text-on-surface">
                Confirm exceptional Admin Override to complete Round 1 with missing evaluations (audit logged).
              </span>
            </label>

            {r1OverrideChecked && (
              <textarea
                rows={2}
                value={r1OverrideReason}
                onChange={(e) => setR1OverrideReason(e.target.value)}
                placeholder="Mandatory reason for exceptional Round 1 completion override..."
                className="w-full p-2.5 rounded-[10px] bg-black/50 border border-white/[0.1] text-[13px] text-on-surface focus:border-warning focus:outline-none"
              />
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                buildRound1MasterReport({
                  teams,
                  activeJudges,
                  allJudges: judges,
                  evaluations,
                  eventState: { ...eventState, round1Status: 'completed' },
                }).downloadExcel()
              }
              className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-3 rounded-[10px] text-[12.5px] font-medium"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-success" />
              <span>R1 Excel</span>
            </button>
            <button
              type="button"
              onClick={() =>
                buildRound1MasterReport({
                  teams,
                  activeJudges,
                  allJudges: judges,
                  evaluations,
                  eventState: { ...eventState, round1Status: 'completed' },
                }).downloadPdf()
              }
              className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-3 rounded-[10px] text-[12.5px] font-medium"
            >
              <FileText className="w-3.5 h-3.5 text-[#64D2FF]" />
              <span>R1 PDF</span>
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setR1ModalOpen(false)}
              className="apple-btn-secondary min-h-10 px-4 rounded-[11px] text-[14px] font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={
                busyAction ||
                (!r1Validation.valid &&
                  (!r1OverrideChecked || !r1OverrideReason.trim()))
              }
              onClick={async () => {
                setBusyAction(true);
                try {
                  await completeRound1(
                    r1Validation.valid ? undefined : r1OverrideReason
                  );
                  setR1ModalOpen(false);
                  setDownloadReadyKind('round1');
                } finally {
                  setBusyAction(false);
                }
              }}
              className="apple-btn-primary min-h-10 px-4 rounded-[11px] text-[14px] font-semibold disabled:opacity-45"
            >
              {r1Validation.valid
                ? 'Confirm & Lock Round 1'
                : 'Override & Lock Round 1'}
            </button>
          </div>
        </div>
      </AppleModal>

      {/* Complete Round 2 Validation Modal */}
      <AppleModal
        open={r2ModalOpen}
        onClose={() => setR2ModalOpen(false)}
        maxWidthClass="max-w-lg"
      >
        <h2 className="text-[19px] font-semibold text-on-surface">
          Complete &amp; Lock Round 2 (AGENTXEC)?
        </h2>
        <p className="text-[13.5px] text-text-secondary">
          Mode:{' '}
          <span className="font-semibold text-on-surface">
            {eventState.round2ScoringMode === 'single_judge_exception'
              ? 'Single-Judge Exception'
              : `Open Multi-Judge Average (${activeJudges.length} Active Judges)`}
          </span>{' '}
          · Finalists covered:{' '}
          <span className="font-semibold text-on-surface tabular-nums">
            {r2Validation.submittedCount} / {r2Validation.expectedCount}
          </span>{' '}
          ({r2Validation.totalJudgeSubmissions ?? 0} total judge marks).
        </p>

        {!r2Validation.valid && (
          <div className="rounded-[14px] bg-danger/10 border border-danger/30 p-3.5 flex flex-col gap-2">
            <p className="text-[13px] font-semibold text-danger">
              Cannot Complete Round 2: {r2Validation.missing.length} Finalist(s) Without Submitted Marks
            </p>
            <div className="max-h-36 overflow-y-auto text-[12px] text-text-secondary space-y-1 font-mono">
              {r2Validation.missing.map((m) => (
                <div key={`${m.teamId}-${m.judgeId}`}>
                  {m.teamId} ({m.teamName}) · Needs {m.judgeName}
                </div>
              ))}
            </div>
            <p className="text-[12px] text-text-secondary">
              Each shortlisted finalist needs at least one submitted Round 2 evaluation before locking Round 2.
            </p>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setR2ModalOpen(false)}
            className="apple-btn-secondary min-h-10 px-4 rounded-[11px] text-[14px] font-medium"
          >
            Close
          </button>
          <button
            type="button"
            disabled={busyAction || !r2Validation.valid}
            onClick={async () => {
              setBusyAction(true);
              try {
                await completeRound2();
                setR2ModalOpen(false);
                setDownloadReadyKind('round2');
              } finally {
                setBusyAction(false);
              }
            }}
            className="apple-btn-primary min-h-10 px-4 rounded-[11px] text-[14px] font-semibold disabled:opacity-45"
          >
            Confirm &amp; Lock Round 2
          </button>
        </div>
      </AppleModal>

      {/* Post-Action Download Data Confirmation Modal */}
      <AppleModal
        open={Boolean(downloadReadyKind)}
        onClose={() => setDownloadReadyKind(null)}
        maxWidthClass="max-w-md"
      >
        <div className="flex items-center gap-2.5 text-success">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <h2 className="text-[19px] font-semibold text-on-surface">
            {downloadReadyKind === 'round1'
              ? 'Round 1 Completed — Download Data'
              : downloadReadyKind === 'round2'
              ? 'Round 2 Completed — Download Data'
              : 'Final Results Published — Download Data'}
          </h2>
        </div>
        <p className="text-[13.5px] text-text-secondary leading-relaxed">
          {downloadReadyKind === 'round1'
            ? 'Round 1 is locked. Click below to download the Round 1 Master Report (Excel or PDF) with all judge scores and NIL entries.'
            : downloadReadyKind === 'round2'
            ? 'Round 2 is locked. Click below to download the Complete Event Master Archive (Excel or PDF).'
            : 'Official standings are published live. Click below to download the Winners & Podium Report (Excel or PDF).'}
        </p>
        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => {
              if (downloadReadyKind === 'round1') {
                buildRound1MasterReport({
                  teams,
                  activeJudges,
                  allJudges: judges,
                  evaluations,
                  eventState: { ...eventState, round1Status: 'completed' },
                }).downloadExcel();
              } else if (downloadReadyKind === 'round2') {
                buildCompleteEventArchive({
                  teams,
                  activeJudges,
                  allJudges: judges,
                  evaluations,
                  eventState: { ...eventState, round2Status: 'completed' },
                }).downloadExcel();
              } else {
                buildFinalWinnersReport({
                  teams,
                  activeJudges,
                  allJudges: judges,
                  evaluations,
                  eventState: { ...eventState, finalResultsPublished: true },
                }).downloadExcel();
              }
            }}
            className="apple-btn-primary inline-flex items-center justify-center gap-2 min-h-10 px-4 rounded-[11px] text-[13.5px] font-semibold flex-1 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Download Data (Excel)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (downloadReadyKind === 'round1') {
                buildRound1MasterReport({
                  teams,
                  activeJudges,
                  allJudges: judges,
                  evaluations,
                  eventState: { ...eventState, round1Status: 'completed' },
                }).downloadPdf();
              } else if (downloadReadyKind === 'round2') {
                buildCompleteEventArchive({
                  teams,
                  activeJudges,
                  allJudges: judges,
                  evaluations,
                  eventState: { ...eventState, round2Status: 'completed' },
                }).downloadPdf();
              } else {
                buildFinalWinnersReport({
                  teams,
                  activeJudges,
                  allJudges: judges,
                  evaluations,
                  eventState: { ...eventState, finalResultsPublished: true },
                }).downloadPdf();
              }
            }}
            className="apple-btn-secondary inline-flex items-center justify-center gap-2 min-h-10 px-4 rounded-[11px] text-[13.5px] font-semibold flex-1 whitespace-nowrap"
          >
            <FileText className="w-4 h-4 text-[#64D2FF]" />
            <span>Download Data (PDF)</span>
          </button>
        </div>
        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={() => setDownloadReadyKind(null)}
            className="apple-btn-secondary min-h-9 px-4 rounded-[10px] text-[13px] font-medium"
          >
            Done
          </button>
        </div>
      </AppleModal>

      {/* Exceptional Reopen Modal */}
      <AppleModal
        open={Boolean(reopenTarget)}
        onClose={() => setReopenTarget(null)}
        maxWidthClass="max-w-md"
      >
        <h2 className="text-[19px] font-semibold text-on-surface">
          Reopen {reopenTarget === 'round1' ? 'Round 1' : 'Round 2'}?
        </h2>
        <p className="text-[13.5px] text-text-secondary">
          Exceptional reopening unlocks judge editing and records a permanent entry in the Governance Audit Trail.
        </p>
        <textarea
          rows={3}
          value={reopenReason}
          onChange={(e) => setReopenReason(e.target.value)}
          placeholder="Enter mandatory authorization reason..."
          className="w-full p-3 rounded-[10px] bg-white/[0.07] border border-white/[0.1] text-[13.5px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
        />
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setReopenTarget(null)}
            className="apple-btn-secondary min-h-10 px-4 rounded-[11px] text-[14px] font-medium"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busyAction || !reopenReason.trim()}
            onClick={async () => {
              setBusyAction(true);
              try {
                if (reopenTarget === 'round1') {
                  await reopenRound1(reopenReason);
                } else {
                  await reopenRound2(reopenReason);
                }
                setReopenTarget(null);
              } finally {
                setBusyAction(false);
              }
            }}
            className="apple-btn-primary min-h-10 px-4 rounded-[11px] text-[14px] font-semibold disabled:opacity-45"
          >
            Authorize Reopen
          </button>
        </div>
      </AppleModal>

      {/* Stop & Reset Confirmation Modal */}
      <AppleModal
        open={Boolean(stopConfirmTarget)}
        onClose={() => setStopConfirmTarget(null)}
        maxWidthClass="max-w-md"
      >
        <div className="flex items-center gap-2.5 text-danger">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <h2 className="text-[18px] font-semibold text-on-surface">
            {stopConfirmTarget === 'round1'
              ? 'Stop & Reset Round 1 to Very First State?'
              : 'Stop Round 2 & Return to Round 1 Ending?'}
          </h2>
        </div>
        <p className="text-[13.5px] text-text-secondary leading-relaxed">
          {stopConfirmTarget === 'round1'
            ? 'Stopping Round 1 will reset the entire event state back to the initial state (Not Started). The active countdown timer will be stopped and cleared, all shortlisted teams will be reset, and the competition returns to the beginning.'
            : 'Stopping Round 2 will halt Round 2 execution, clear the active countdown timer, and return the event state to Round 1 Ending (Round 1 Completed, Round 2 Not Started).'}
        </p>
        <label className="flex flex-col gap-1 text-left">
          <span className="text-[12px] font-medium text-text-secondary">
            Reason for Reset / Stop
          </span>
          <textarea
            rows={2}
            value={stopReason}
            onChange={(e) => setStopReason(e.target.value)}
            placeholder={
              stopConfirmTarget === 'round1'
                ? 'e.g., Restarting competition schedule or technical reset'
                : 'e.g., Restarting Round 2 or adjustments needed'
            }
            className="w-full p-2.5 rounded-[10px] bg-white/[0.07] border border-white/[0.1] text-[13px] text-on-surface focus:border-danger focus:outline-none"
          />
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setStopConfirmTarget(null)}
            className="apple-btn-secondary min-h-10 px-4 rounded-[11px] text-[14px] font-medium"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busyAction}
            onClick={async () => {
              setBusyAction(true);
              try {
                if (stopConfirmTarget === 'round1') {
                  await stopAndResetRound1(stopReason);
                } else if (stopConfirmTarget === 'round2') {
                  await stopAndResetRound2(stopReason);
                }
                setStopConfirmTarget(null);
                setStopReason('');
              } finally {
                setBusyAction(false);
              }
            }}
            className="bg-danger hover:bg-danger/90 text-white min-h-10 px-4 rounded-[11px] text-[14px] font-semibold transition-colors disabled:opacity-45"
          >
            {stopConfirmTarget === 'round1' ? 'Stop & Reset Round 1' : 'Stop Round 2'}
          </button>
        </div>
      </AppleModal>
    </>
  );
}
