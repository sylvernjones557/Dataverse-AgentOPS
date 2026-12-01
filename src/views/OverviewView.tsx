import {
  CheckCircle2,
  ChevronRight,
  Clock,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useEvaluation } from '../context/EvaluationContext';
import { formatPercent } from '../utils/scoring';

export function OverviewView() {
  const { state, navigate } = useEvaluation();

  const totalTeams = state.teams.length;
  const evaluatedTeams = state.teams.filter((t) => t.round1Status === 'Evaluated').length;
  const pendingTeams = totalTeams - evaluatedTeams;
  const shortlistedTeams = state.teams.filter((t) => t.shortlisted).length;
  const completionPct = totalTeams > 0 ? (evaluatedTeams / totalTeams) * 100 : 0;

  const r2Evaluated = state.teams.filter(
    (t) => t.shortlisted && t.round2Status === 'Evaluated'
  ).length;
  const r2CompletionPct =
    shortlistedTeams > 0 ? (r2Evaluated / shortlistedTeams) * 100 : 0;

  const isRound2 = state.activeRound === 'round2';

  const partitionSummaries = state.partitions.map((partition) => {
    const judge = state.judges.find((j) => j.id === partition.judgeId);
    const teamsInPartition = state.teams.filter((t) => t.partitionId === partition.id);
    const doneCount = teamsInPartition.filter(
      (t) => t.round1Status === 'Evaluated'
    ).length;
    const pendingCount = teamsInPartition.length - doneCount;
    const pct =
      teamsInPartition.length > 0 ? (doneCount / teamsInPartition.length) * 100 : 0;
    return {
      partition,
      judgeName: judge?.name ?? 'Unassigned',
      total: teamsInPartition.length,
      doneCount,
      pendingCount,
      pct,
    };
  });

  const pendingJudgesCount = partitionSummaries.filter((p) => p.pendingCount > 0).length;

  return (
    <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-9 max-w-6xl w-full flex flex-col gap-6 lg:gap-9">
      {/* Greeting Header */}
      <section className="flex flex-col gap-1">
        <h1 className="text-[28px] lg:text-[34px] leading-[34px] lg:leading-[41px] tracking-[-0.025em] font-semibold text-on-surface text-balance">
          Good morning.
        </h1>
        <p className="text-[14px] lg:text-[15px] leading-[20px] lg:leading-[22px] text-text-secondary">
          Your evaluation workspace is ready.
        </p>
      </section>

      {/* Summary Metrics */}
      <section
        aria-label="Evaluation summary metrics"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4"
      >
        <article className="apple-card rounded-[18px] p-4 lg:p-5 flex flex-col gap-2">
          <header className="flex items-center justify-between">
            <h2 className="text-[12px] font-medium text-text-secondary">
              Total Teams
            </h2>
            <span className="hidden sm:flex w-7 h-7 rounded-[8px] bg-white/[0.06] border border-white/[0.08] items-center justify-center">
              <Users className="w-[15px] h-[15px] text-text-secondary" />
            </span>
          </header>
          <p className="text-[26px] lg:text-[34px] leading-[32px] lg:leading-[40px] tracking-[-0.025em] font-semibold text-on-surface tabular-nums">
            {totalTeams}
          </p>
          <p className="hidden sm:block text-[13px] text-text-secondary">
            {state.partitions.length} active partitions
          </p>
        </article>

        <article className="apple-card rounded-[18px] p-4 lg:p-5 flex flex-col gap-2">
          <header className="flex items-center justify-between">
            <h2 className="text-[12px] font-medium text-text-secondary">
              Evaluated Teams
            </h2>
            <span className="hidden sm:flex w-7 h-7 rounded-[8px] bg-success/15 border border-success/25 items-center justify-center">
              <CheckCircle2 className="w-[15px] h-[15px] text-success" />
            </span>
          </header>
          <p className="text-[26px] lg:text-[34px] leading-[32px] lg:leading-[40px] tracking-[-0.025em] font-semibold text-success sm:text-on-surface tabular-nums">
            {evaluatedTeams}
          </p>
          <p className="hidden sm:block text-[13px] text-success tabular-nums font-medium">
            {formatPercent(completionPct)} complete
          </p>
        </article>

        <article className="apple-card rounded-[18px] p-4 lg:p-5 flex flex-col gap-2">
          <header className="flex items-center justify-between">
            <h2 className="text-[12px] font-medium text-text-secondary">
              Pending Evaluations
            </h2>
            <span className="hidden sm:flex w-7 h-7 rounded-[8px] bg-warning/15 border border-warning/25 items-center justify-center">
              <Clock className="w-[15px] h-[15px] text-warning" />
            </span>
          </header>
          <p className="text-[26px] lg:text-[34px] leading-[32px] lg:leading-[40px] tracking-[-0.025em] font-semibold text-warning sm:text-on-surface tabular-nums">
            {pendingTeams}
          </p>
          <p className="hidden sm:block text-[13px] text-warning tabular-nums font-medium">
            {pendingTeams === 0
              ? 'All evaluations complete'
              : `Across ${pendingJudgesCount} ${pendingJudgesCount === 1 ? 'judge' : 'judges'}`}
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
            Target for Round 2
          </p>
        </article>
      </section>

      {/* Current Round & Quick Actions */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {/* Current Round */}
        <article
          className="lg:col-span-2 apple-card rounded-[20px] p-5 lg:p-6 flex flex-col justify-between gap-6"
          style={{
            backgroundImage:
              'radial-gradient(circle at 0% 0%, rgba(10, 132, 255, 0.14), transparent 60%)',
          }}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[12px] font-medium text-text-secondary">Current Round</p>
              <h2 className="text-[19px] lg:text-[21px] leading-[24px] lg:leading-[27px] tracking-[-0.015em] font-semibold text-on-surface mt-1">
                {isRound2 ? 'Round 2 — AGENTXEC' : 'Round 1 — THINK-2-FLOW'}
              </h2>
            </div>
            <span
              role="status"
              className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[12px] font-medium ${
                isRound2
                  ? 'bg-[#0A84FF]/15 text-[#64D2FF] border-[#0A84FF]/25'
                  : 'bg-success/15 text-success border-success/25'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isRound2 ? 'bg-[#0A84FF]' : 'bg-success'
                }`}
                aria-hidden="true"
              />
              <span>In Progress</span>
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between">
              <span className="text-[14px] text-text-secondary">
                Overall evaluation completion
              </span>
              <span className="text-[20px] font-semibold text-on-surface tabular-nums tracking-[-0.01em]">
                {formatPercent(isRound2 ? r2CompletionPct : completionPct)}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#007AFF] to-[#64D2FF] rounded-full transition-all duration-300"
                style={{
                  width: `${isRound2 ? r2CompletionPct : completionPct}%`,
                }}
              />
            </div>
            <div className="flex items-center justify-between pt-0.5">
              <span className="text-[12px] font-medium text-text-secondary tabular-nums">
                {isRound2
                  ? `${r2Evaluated} of ${shortlistedTeams} shortlisted teams evaluated`
                  : `${evaluatedTeams} of ${totalTeams} teams evaluated`}
              </span>
              <span className="text-[12px] font-medium text-text-secondary">
                {isRound2 ? 'Combined max: 100 pts' : 'Max score: 50 pts'}
              </span>
            </div>
          </div>
        </article>

        {/* Quick Actions — Apple Inset Grouped List */}
        <article className="apple-card rounded-[20px] p-5 lg:p-6 flex flex-col gap-3.5">
          <h2 className="text-[19px] tracking-[-0.015em] font-semibold text-on-surface">
            Quick Actions
          </h2>
          <div className="rounded-[12px] bg-white/[0.04] border border-white/[0.07] divide-y divide-white/[0.07] overflow-hidden">
            <button
              type="button"
              onClick={() => navigate('teams')}
              className="w-full flex items-center justify-between px-3.5 py-2.5 text-on-surface hover:bg-white/[0.06] active:bg-white/[0.09] transition-colors text-left"
            >
              <span className="text-[14px] font-medium">View Teams</span>
              <ChevronRight className="w-4 h-4 text-[#8E8E93]" />
            </button>
            <button
              type="button"
              onClick={() => navigate('partitions')}
              className="w-full flex items-center justify-between px-3.5 py-2.5 text-on-surface hover:bg-white/[0.06] active:bg-white/[0.09] transition-colors text-left"
            >
              <span className="text-[14px] font-medium">Manage Partitions</span>
              <ChevronRight className="w-4 h-4 text-[#8E8E93]" />
            </button>
            <button
              type="button"
              onClick={() => navigate('progress')}
              className="w-full flex items-center justify-between px-3.5 py-2.5 text-on-surface hover:bg-white/[0.06] active:bg-white/[0.09] transition-colors text-left"
            >
              <span className="text-[14px] font-medium">Evaluation Progress</span>
              <ChevronRight className="w-4 h-4 text-[#8E8E93]" />
            </button>
            <button
              type="button"
              onClick={() =>
                navigate(isRound2 ? 'final-results' : 'shortlisting')
              }
              className="w-full flex items-center justify-between px-3.5 py-2.5 text-on-surface hover:bg-white/[0.06] active:bg-white/[0.09] transition-colors text-left"
            >
              <span className="text-[14px] font-medium">View Results</span>
              <ChevronRight className="w-4 h-4 text-[#8E8E93]" />
            </button>
          </div>
        </article>
      </section>

      {/* Partition Overview & Recent Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Partition Overview */}
        <article className="apple-card rounded-[20px] p-5 lg:p-6 flex flex-col gap-3">
          <header className="flex items-center justify-between">
            <h2 className="text-[19px] tracking-[-0.015em] font-semibold text-on-surface">
              Partition Overview
            </h2>
            <button
              type="button"
              onClick={() => navigate('progress')}
              className="text-[13px] font-medium text-[#0A84FF] hover:opacity-80 transition-opacity"
            >
              View All
            </button>
          </header>
          <div className="divide-y divide-white/[0.08]">
            {partitionSummaries.map((item) => (
              <button
                key={item.partition.id}
                type="button"
                onClick={() => navigate('progress')}
                className="group w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-white/[0.04] rounded-[10px] px-2 -mx-2 transition-colors"
              >
                <div>
                  <p className="text-[14px] font-medium text-on-surface">
                    {item.judgeName}
                  </p>
                  <p className="text-[13px] text-text-secondary tabular-nums">
                    {item.partition.name} · {item.doneCount} completed,{' '}
                    {item.pendingCount} pending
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
                  <ChevronRight className="w-4 h-4 text-[#8E8E93] opacity-60 group-hover:opacity-100 transition-opacity" />
                </div>
              </button>
            ))}
          </div>
        </article>

        {/* Recent Activity */}
        <article className="apple-card rounded-[20px] p-5 lg:p-6 flex flex-col gap-3">
          <header className="flex items-center justify-between">
            <h2 className="text-[19px] tracking-[-0.015em] font-semibold text-on-surface">
              Recent Activity
            </h2>
            <span className="text-[12px] font-medium text-text-secondary">
              Today
            </span>
          </header>
          <div className="divide-y divide-white/[0.08]">
            {state.activities.slice(0, 5).map((act) => {
              const dotColor =
                act.type === 'success'
                  ? 'bg-success'
                  : act.type === 'primary'
                  ? 'bg-[#0A84FF]'
                  : act.type === 'warning'
                  ? 'bg-warning'
                  : 'bg-[#8E8E93]';

              return (
                <div
                  key={act.id}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-[14px] text-on-surface truncate">
                        {act.title}{' '}
                        {act.teamId && (
                          <button
                            type="button"
                            onClick={() => navigate('evaluate-r1', act.teamId)}
                            className="font-mono text-[13px] font-medium text-[#0A84FF] hover:underline"
                          >
                            {act.teamId}
                          </button>
                        )}
                      </p>
                      <p className="text-[12px] font-medium text-text-secondary truncate">
                        {act.subtitle}
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-medium text-text-secondary tabular-nums shrink-0">
                    {act.timestampLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </article>
      </section>
    </main>
  );
}
