import { isTeamEligible } from '../utils/teamEligibility';
import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronRight,
  Clock,
  Lock,
  Play,
  RotateCcw,
  ShieldCheck,
  Timer,
  Unlock,
  Users,
} from 'lucide-react';
import { useEvaluation } from '../context/EvaluationContext';
import {
  compareTeamIds,
  formatPercent,
  getTeamRound1Summary,
  validateRound1Completion,
  validateRound2Completion,
} from '../utils/scoring';
import { AppleModal } from '../components/AppleModal';

export function OverviewView() {
  const {
    activeWorkspaceRole,
    matchedJudge,
    eventState,
    teams,
    activeJudges,
    partitions,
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
    () =>
      validateRound1Completion(
        activeTeams,
        eventState,
        activeJudges,
        partitions,
        evaluations
      ),
    [activeTeams, eventState, activeJudges, partitions, evaluations]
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

  const partitionOrJudgeSummaries = useMemo(() => {
    if (eventState.partitionMode === 'enabled') {
      const visibleParts = partitions.slice(0, eventState.partitionCount);
      return visibleParts.map((part) => {
        const judge = activeJudges.find((j) => j.id === part.judgeId);
        const teamsInPart = activeTeams.filter((t) => t.partitionId === part.id);
        const doneCount = teamsInPart.filter((t) => {
          const sum = getTeamRound1Summary(
            t,
            eventState,
            activeJudges,
            partitions,
            evaluations
          );
          return sum.isComplete;
        }).length;
        const pendingCount = teamsInPart.length - doneCount;
        const pct =
          teamsInPart.length > 0 ? (doneCount / teamsInPart.length) * 100 : 0;
        return {
          id: part.id,
          title: judge?.name ?? 'Unassigned',
          subtitle: `${part.name} · ${doneCount} completed, ${pendingCount} pending`,
          pct,
        };
      });
    }

    return activeJudges.map((judge) => {
      const doneCount = activeTeams.filter((t) =>
        evaluations.some(
          (e) =>
            e.round === 'round1' &&
            e.teamId === t.id &&
            e.judgeId === judge.id &&
            e.status === 'Submitted'
        )
      ).length;
      const pendingCount = Math.max(0, activeTeams.length - doneCount);
      const pct =
        activeTeams.length > 0 ? (doneCount / activeTeams.length) * 100 : 0;
      return {
        id: judge.id,
        title: judge.name,
        subtitle: `Unified Mode · ${doneCount} completed, ${pendingCount} pending`,
        pct,
      };
    });
  }, [eventState, partitions, activeJudges, activeTeams, evaluations]);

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
                ? `${activeJudges.length} active ${activeJudges.length === 1 ? 'judge' : 'judges'} · ${eventState.partitionMode === 'enabled' ? `Partition Mode (${eventState.partitionCount})` : 'Unified Mode'}`
                : 'Your assigned evaluation workspace is synced live.'}
            </p>
          </div>
        </section>

        {/* Summary Metrics */}
        <section
          aria-label="Evaluation summary metrics"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4"
        >
          <article className="apple-card rounded-[18px] p-4 lg:p-5 flex flex-col gap-2">
            <header className="flex items-center justify-between">
              <h2 className="text-[12px] font-medium text-text-secondary">
                {isAdmin ? 'Active Teams' : 'My Assigned Teams'}
              </h2>
              <span className="hidden sm:flex w-7 h-7 rounded-[8px] bg-white/[0.06] border border-white/[0.08] items-center justify-center">
                <Users className="w-[15px] h-[15px] text-text-secondary" />
              </span>
            </header>
            <p className="text-[26px] lg:text-[34px] leading-[32px] lg:leading-[40px] tracking-[-0.025em] font-semibold text-on-surface tabular-nums">
              {totalTeams}
            </p>
            <p className="hidden sm:block text-[13px] text-text-secondary">
              {eventState.partitionMode === 'enabled'
                ? `${eventState.partitionCount} active ${eventState.partitionCount === 1 ? 'partition' : 'partitions'}`
                : `${activeJudges.length} active ${activeJudges.length === 1 ? 'judge' : 'judges'}`}
            </p>
          </article>

          <article className="apple-card rounded-[18px] p-4 lg:p-5 flex flex-col gap-2">
            <header className="flex items-center justify-between">
              <h2 className="text-[12px] font-medium text-text-secondary">
                R1 Evaluations Done
              </h2>
              <span className="hidden sm:flex w-7 h-7 rounded-[8px] bg-success/15 border border-success/25 items-center justify-center">
                <CheckCircle2 className="w-[15px] h-[15px] text-success" />
              </span>
            </header>
            <p className="text-[26px] lg:text-[34px] leading-[32px] lg:leading-[40px] tracking-[-0.025em] font-semibold text-success sm:text-on-surface tabular-nums">
              {r1EvaluatedCount}{' '}
              <span className="text-[15px] text-text-secondary font-normal">
                / {r1ExpectedCount}
              </span>
            </p>
            <p className="hidden sm:block text-[13px] text-success tabular-nums font-medium">
              {formatPercent(r1Pct)} complete
            </p>
          </article>

          <article className="apple-card rounded-[18px] p-4 lg:p-5 flex flex-col gap-2">
            <header className="flex items-center justify-between">
              <h2 className="text-[12px] font-medium text-text-secondary">
                R1 Pending
              </h2>
              <span className="hidden sm:flex w-7 h-7 rounded-[8px] bg-warning/15 border border-warning/25 items-center justify-center">
                <Clock className="w-[15px] h-[15px] text-warning" />
              </span>
            </header>
            <p className="text-[26px] lg:text-[34px] leading-[32px] lg:leading-[40px] tracking-[-0.025em] font-semibold text-warning sm:text-on-surface tabular-nums">
              {r1PendingCount}
            </p>
            <p className="hidden sm:block text-[13px] text-warning tabular-nums font-medium">
              {r1PendingCount === 0
                ? 'All Round 1 complete'
                : 'Awaiting submission'}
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
                    <div className="flex items-center gap-2">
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
                  {eventState.round2Status === 'in_progress' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setR2ModalOpen(true)}
                        className="apple-btn-primary inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-[10px] text-[13px] font-semibold whitespace-nowrap"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Complete Round 2</span>
                      </button>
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
                    disabled={eventState.round2Status !== 'completed'}
                    onClick={() => publishFinalResults()}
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
                    ? `${r2EvaluatedCount} of ${r2ExpectedCount} expected Round 2 evaluations`
                    : `${r1EvaluatedCount} of ${r1ExpectedCount} expected Round 1 evaluations`}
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
                  {isAdmin ? 'Teams & Chit Allocation' : 'Evaluate Assigned Teams'}
                </span>
                <ChevronRight className="w-4 h-4 text-[#8E8E93]" />
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => navigate('partitions')}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 text-on-surface hover:bg-white/[0.06] transition-colors text-left"
                >
                  <span className="text-[14px] font-medium">
                    Round 1 Mode &amp; Partitions
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#8E8E93]" />
                </button>
              )}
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

        {/* Judge / Partition Breakdown & Admin Audit Activity */}
        {isAdmin && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            <article className="apple-card rounded-[20px] p-5 lg:p-6 flex flex-col gap-3">
              <header className="flex items-center justify-between">
                <h2 className="text-[19px] tracking-[-0.015em] font-semibold text-on-surface">
                  {eventState.partitionMode === 'enabled'
                    ? 'Partition Overview'
                    : 'Judge Progress Overview'}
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
                {partitionOrJudgeSummaries.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate('progress')}
                    className="group w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-white/[0.04] rounded-[10px] px-2 -mx-2 transition-colors"
                  >
                    <div>
                      <p className="text-[14px] font-medium text-on-surface">
                        {item.title}
                      </p>
                      <p className="text-[13px] text-text-secondary tabular-nums">
                        {item.subtitle}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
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
          Submitted evaluations:{' '}
          <span className="font-semibold text-on-surface tabular-nums">
            {r1Validation.submittedCount} / {r1Validation.expectedCount}
          </span>
          . Once completed, Judge Round 1 editing is disabled while preserving all marks and remarks.
        </p>

        {!r1Validation.valid && (
          <div className="rounded-[14px] bg-warning/10 border border-warning/30 p-3.5 flex flex-col gap-2.5">
            <p className="text-[13px] font-semibold text-warning">
              {r1Validation.missing.length} Required Evaluation(s) Missing — Normal Completion Blocked
            </p>
            <div className="max-h-32 overflow-y-auto text-[12px] text-text-secondary space-y-1 font-mono">
              {r1Validation.missing.map((m) => (
                <div key={`${m.teamId}-${m.judgeId}`}>
                  {m.teamId} ({m.teamName}) · Missing {m.judgeName}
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

        <div className="flex justify-end gap-2 pt-2">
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
              : 'Normal Two-Judge Average'}
          </span>{' '}
          · Submitted:{' '}
          <span className="font-semibold text-on-surface tabular-nums">
            {r2Validation.submittedCount} / {r2Validation.expectedCount}
          </span>
        </p>

        {!r2Validation.valid && (
          <div className="rounded-[14px] bg-danger/10 border border-danger/30 p-3.5 flex flex-col gap-2">
            <p className="text-[13px] font-semibold text-danger">
              Cannot Complete Round 2: {r2Validation.missing.length} Evaluation(s) Missing
            </p>
            <div className="max-h-36 overflow-y-auto text-[12px] text-text-secondary space-y-1 font-mono">
              {r2Validation.missing.map((m) => (
                <div key={`${m.teamId}-${m.judgeId}`}>
                  {m.teamId} ({m.teamName}) · Missing {m.judgeName}
                </div>
              ))}
            </div>
            <p className="text-[12px] text-text-secondary">
              Wait for all required judge submissions or switch to Single-Judge Exception mode in AgentXec if a judge is unavailable.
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
