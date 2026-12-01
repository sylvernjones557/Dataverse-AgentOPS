import { useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useEvaluation } from '../context/EvaluationContext';
import { formatPercent } from '../utils/scoring';

export function ProgressView() {
  const { state, navigate } = useEvaluation();
  const [selectedPartitionId, setSelectedPartitionId] = useState<string>(
    state.partitions[1]?.id ?? state.partitions[0]?.id ?? 'p1'
  );

  const totalAssigned = state.teams.length;
  const completedCount = state.teams.filter(
    (t) => t.round1Status === 'Evaluated'
  ).length;
  const pendingCount = totalAssigned - completedCount;
  const overallPct =
    totalAssigned > 0 ? (completedCount / totalAssigned) * 100 : 0;

  const partitionRows = useMemo(() => {
    return state.partitions.map((partition, index) => {
      const judge = state.judges.find((j) => j.id === partition.judgeId);
      const teams = state.teams
        .filter((t) => t.partitionId === partition.id)
        .sort((a, b) => a.id.localeCompare(b.id));
      const completed = teams.filter((t) => t.round1Status === 'Evaluated');
      const pending = teams.filter((t) => t.round1Status !== 'Evaluated');
      const pct = teams.length > 0 ? (completed.length / teams.length) * 100 : 0;
      const rangeLabel =
        teams.length > 0
          ? `${teams[0].id} to ${teams[teams.length - 1].id}`
          : 'No teams';

      return {
        index: index + 1,
        partition,
        judgeName: judge?.name ?? 'Unassigned',
        judgeShort: judge?.shortName ?? 'Unassigned',
        teams,
        completed,
        pending,
        pct,
        rangeLabel,
      };
    });
  }, [state.partitions, state.judges, state.teams]);

  const activeDetail =
    partitionRows.find((r) => r.partition.id === selectedPartitionId) ??
    partitionRows[0];

  return (
    <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-9 max-w-6xl w-full flex flex-col gap-6">
      <section className="flex flex-col gap-1">
        <h1 className="text-[26px] lg:text-[32px] leading-[32px] lg:leading-[38px] tracking-[-0.025em] font-semibold text-on-surface">
          Evaluation Progress
        </h1>
        <p className="text-[14px] lg:text-[15px] text-text-secondary">
          Real-time completion tracking across Round 1 judges and partitions.
        </p>
      </section>

      {/* Overall Summary Metrics */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
        <article className="apple-card rounded-[18px] p-4 lg:p-5 flex flex-col gap-1.5">
          <h2 className="text-[12px] font-medium text-text-secondary">
            Overall Completion
          </h2>
          <p className="text-[26px] lg:text-[34px] leading-[32px] lg:leading-[40px] tracking-[-0.025em] font-semibold text-on-surface tabular-nums">
            {formatPercent(overallPct)}
          </p>
          <div className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden mt-1">
            <div
              className="h-full bg-gradient-to-r from-[#007AFF] to-[#64D2FF] rounded-full transition-all duration-300"
              style={{ width: `${overallPct}%` }}
            />
          </div>
        </article>

        <article className="apple-card rounded-[18px] p-4 lg:p-5 flex flex-col gap-1.5">
          <h2 className="text-[12px] font-medium text-text-secondary">
            Total Assigned
          </h2>
          <p className="text-[26px] lg:text-[34px] leading-[32px] lg:leading-[40px] tracking-[-0.025em] font-semibold text-on-surface tabular-nums">
            {totalAssigned}
          </p>
          <p className="text-[13px] text-text-secondary">
            Across {state.partitions.length} partitions
          </p>
        </article>

        <article className="apple-card rounded-[18px] p-4 lg:p-5 flex flex-col gap-1.5">
          <h2 className="text-[12px] font-medium text-text-secondary">
            Completed
          </h2>
          <p className="text-[26px] lg:text-[34px] leading-[32px] lg:leading-[40px] tracking-[-0.025em] font-semibold text-success tabular-nums">
            {completedCount}
          </p>
          <p className="text-[13px] text-text-secondary">
            Submitted &amp; locked
          </p>
        </article>

        <article className="apple-card rounded-[18px] p-4 lg:p-5 flex flex-col gap-1.5">
          <h2 className="text-[12px] font-medium text-text-secondary">
            Pending
          </h2>
          <p className="text-[26px] lg:text-[34px] leading-[32px] lg:leading-[40px] tracking-[-0.025em] font-semibold text-warning tabular-nums">
            {pendingCount}
          </p>
          <p className="text-[13px] text-text-secondary">
            Awaiting submission
          </p>
        </article>
      </section>

      {/* Judge Progress Rows + Clickable Detail */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 apple-card rounded-[20px] overflow-hidden">
          <header className="px-6 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[19px] tracking-[-0.015em] font-semibold text-on-surface">
              Judge Breakdown
            </h2>
            <span className="text-[12px] font-medium text-text-secondary">
              Select a row to inspect partition
            </span>
          </header>

          <div className="divide-y divide-white/[0.08]">
            {partitionRows.map((row) => {
              const isSelected = activeDetail?.partition.id === row.partition.id;
              const isDone = row.pct === 100;

              return (
                <button
                  key={row.partition.id}
                  type="button"
                  onClick={() => setSelectedPartitionId(row.partition.id)}
                  className={`w-full text-left px-6 py-4 transition-colors duration-150 flex flex-col gap-2.5 ${
                    isSelected
                      ? 'bg-white/[0.08]'
                      : 'hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-[16px] font-medium text-on-surface tracking-[-0.01em]">
                        Judge {row.index} · {row.judgeName}
                      </p>
                      <p className="text-[13px] text-text-secondary tabular-nums mt-0.5">
                        {row.partition.name} ({row.rangeLabel}) · {row.teams.length}{' '}
                        assigned, {row.completed.length} completed,{' '}
                        {row.pending.length} pending
                      </p>
                    </div>
                    <span
                      className={`text-[19px] font-semibold tabular-nums ${
                        isDone ? 'text-success' : 'text-warning'
                      }`}
                    >
                      {formatPercent(row.pct)}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isDone ? 'bg-success' : 'bg-warning'
                      }`}
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Partition Detail Inspector */}
        {activeDetail && (
          <aside className="apple-card rounded-[20px] p-6 flex flex-col gap-4">
            <header className="pb-3 border-b border-white/[0.08]">
              <p className="text-[12px] font-medium text-text-secondary">
                Partition Detail
              </p>
              <h2 className="text-[19px] tracking-[-0.015em] font-semibold text-on-surface mt-0.5">
                {activeDetail.partition.name} · {activeDetail.judgeShort}
              </h2>
            </header>

            <div className="flex flex-col gap-2">
              <p className="text-[12px] font-semibold text-warning">
                Pending Teams ({activeDetail.pending.length})
              </p>
              {activeDetail.pending.length === 0 ? (
                <p className="text-[13px] text-text-secondary py-2">
                  All assigned teams in this partition have been submitted.
                </p>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {activeDetail.pending.map((team) => (
                    <button
                      key={team.id}
                      type="button"
                      onClick={() => navigate('evaluate-r1', team.id)}
                      className="flex items-center justify-between px-3 py-2.5 rounded-[10px] bg-white/[0.06] border border-white/[0.08] hover:bg-white/[0.1] transition-colors text-left"
                    >
                      <span className="font-mono text-[13px] font-medium text-on-surface truncate">
                        {team.id} · {team.name}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-warning shrink-0 ml-2">
                        <span>{team.round1Status}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <p className="text-[12px] font-semibold text-success">
                Completed Teams ({activeDetail.completed.length})
              </p>
              {activeDetail.completed.length === 0 ? (
                <p className="text-[13px] text-text-secondary">
                  No completed evaluations yet.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {activeDetail.completed.map((team) => (
                    <button
                      key={team.id}
                      type="button"
                      onClick={() => navigate('evaluate-r1', team.id)}
                      className="font-mono text-[11.5px] font-medium px-2.5 py-1 rounded-[8px] bg-success/15 text-success border border-success/20 hover:bg-success/25 transition-colors"
                    >
                      {team.id}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </aside>
        )}
      </section>
    </main>
  );
}
