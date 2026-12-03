import { isTeamEligible } from '../utils/teamEligibility';
import { useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useEvaluation } from '../context/EvaluationContext';
import {
  compareTeamIds,
  formatPercent,
  validateRound1Completion,
} from '../utils/scoring';

export function ProgressView() {
  const {
    activeWorkspaceRole,
    matchedJudge,
    teams,
    eventState,
    activeJudges,
    partitions,
    evaluations,
    navigate,
  } = useEvaluation();

  const isAdmin = activeWorkspaceRole === 'admin';
  const activeTeams = useMemo(
    () =>
      teams
        .filter(isTeamEligible)
        .sort((a, b) => compareTeamIds(a.id, b.id)),
    [teams]
  );

  const visibleJudges = useMemo(
    () => (isAdmin ? activeJudges : matchedJudge ? [matchedJudge] : []),
    [isAdmin, activeJudges, matchedJudge]
  );

  const rows = useMemo(() => {
    if (eventState.partitionMode === 'enabled') {
      const visiblePartitions = isAdmin
        ? partitions.slice(0, eventState.partitionCount)
        : partitions.filter((p) => p.judgeId === matchedJudge?.id);

      return visiblePartitions.map((part, idx) => {
        const judge = visibleJudges.find((j) => j.id === part.judgeId);
        const scopedTeams = activeTeams.filter((t) => t.partitionId === part.id);
        const completed = scopedTeams.filter((t) =>
          evaluations.some(
            (e) =>
              e.round === 'round1' &&
              e.teamId === t.id &&
              e.judgeId === part.judgeId &&
              e.status === 'Submitted'
          )
        );
        const pending = scopedTeams.filter(
          (t) => !completed.some((c) => c.id === t.id)
        );
        const pct =
          scopedTeams.length > 0
            ? (completed.length / scopedTeams.length) * 100
            : 0;
        const rangeLabel =
          scopedTeams.length > 0
            ? `${scopedTeams[0].id} to ${scopedTeams[scopedTeams.length - 1].id}`
            : 'No teams';
        return {
          key: part.id,
          title: `${part.name} · ${judge?.name ?? 'Unassigned'}`,
          subtitle: `${rangeLabel} · ${scopedTeams.length} assigned`,
          shortTitle: `${part.name} · ${judge?.shortName ?? 'Judge'}`,
          index: idx + 1,
          teams: scopedTeams,
          completed,
          pending,
          pct,
        };
      });
    }

    return visibleJudges.map((judge, idx) => {
      const completed = activeTeams.filter((t) =>
        evaluations.some(
          (e) =>
            e.round === 'round1' &&
            e.teamId === t.id &&
            e.judgeId === judge.id &&
            e.status === 'Submitted'
        )
      );
      const pending = activeTeams.filter(
        (t) => !completed.some((c) => c.id === t.id)
      );
      const pct =
        activeTeams.length > 0
          ? (completed.length / activeTeams.length) * 100
          : 0;
      return {
        key: judge.id,
        title: `${judge.name}`,
        subtitle: `Unified Mode · ${activeTeams.length} assigned`,
        shortTitle: judge.shortName,
        index: idx + 1,
        teams: activeTeams,
        completed,
        pending,
        pct,
      };
    });
  }, [
    eventState.partitionMode,
    eventState.partitionCount,
    isAdmin,
    partitions,
    matchedJudge,
    visibleJudges,
    activeTeams,
    evaluations,
  ]);

  const [selectedKey, setSelectedKey] = useState<string>(rows[0]?.key ?? '');
  const activeDetail = rows.find((r) => r.key === selectedKey) ?? rows[0];

  const r1Totals = useMemo(() => {
    if (!isAdmin && matchedJudge) {
      const total = activeTeams.length;
      const done = rows[0]?.completed.length ?? 0;
      return {
        expectedCount: total,
        submittedCount: done,
        pendingCount: Math.max(0, total - done),
        pct: total > 0 ? (done / total) * 100 : 0,
      };
    }
    const val = validateRound1Completion(
      activeTeams,
      eventState,
      activeJudges,
      partitions,
      evaluations
    );
    return {
      expectedCount: val.expectedCount,
      submittedCount: val.submittedCount,
      pendingCount: Math.max(0, val.expectedCount - val.submittedCount),
      pct:
        val.expectedCount > 0
          ? (val.submittedCount / val.expectedCount) * 100
          : 0,
    };
  }, [
    isAdmin,
    matchedJudge,
    activeTeams,
    rows,
    eventState,
    activeJudges,
    partitions,
    evaluations,
  ]);

  return (
    <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-9 max-w-6xl w-full flex flex-col gap-6">
      <section className="flex flex-col gap-1">
        <h1 className="text-[26px] lg:text-[32px] leading-[32px] lg:leading-[38px] tracking-[-0.025em] font-semibold text-on-surface">
          Evaluation Progress
        </h1>
        <p className="text-[14px] lg:text-[15px] text-text-secondary">
          Dynamic Round 1 completion tracking ({eventState.partitionMode === 'enabled' ? 'Partition Mode' : 'Unified Mode'}).
        </p>
      </section>

      {/* Dynamic Overall Summary Metrics */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
        <article className="apple-card rounded-[18px] p-4 lg:p-5 flex flex-col gap-1.5">
          <h2 className="text-[12px] font-medium text-text-secondary">
            Overall Completion
          </h2>
          <p className="text-[26px] lg:text-[34px] leading-[32px] lg:leading-[40px] tracking-[-0.025em] font-semibold text-on-surface tabular-nums">
            {formatPercent(r1Totals.pct)}
          </p>
          <div className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden mt-1">
            <div
              className="h-full bg-gradient-to-r from-[#007AFF] to-[#64D2FF] rounded-full transition-all duration-300"
              style={{ width: `${r1Totals.pct}%` }}
            />
          </div>
        </article>

        <article className="apple-card rounded-[18px] p-4 lg:p-5 flex flex-col gap-1.5">
          <h2 className="text-[12px] font-medium text-text-secondary">
            Expected Evaluations
          </h2>
          <p className="text-[26px] lg:text-[34px] leading-[32px] lg:leading-[40px] tracking-[-0.025em] font-semibold text-on-surface tabular-nums">
            {r1Totals.expectedCount}
          </p>
          <p className="text-[13px] text-text-secondary">
            {activeTeams.length} teams · {visibleJudges.length}{' '}
            {visibleJudges.length === 1 ? 'judge' : 'judges'}
          </p>
        </article>

        <article className="apple-card rounded-[18px] p-4 lg:p-5 flex flex-col gap-1.5">
          <h2 className="text-[12px] font-medium text-text-secondary">
            Submitted
          </h2>
          <p className="text-[26px] lg:text-[34px] leading-[32px] lg:leading-[40px] tracking-[-0.025em] font-semibold text-success tabular-nums">
            {r1Totals.submittedCount}
          </p>
          <p className="text-[13px] text-text-secondary">
            Completed evaluations
          </p>
        </article>

        <article className="apple-card rounded-[18px] p-4 lg:p-5 flex flex-col gap-1.5">
          <h2 className="text-[12px] font-medium text-text-secondary">
            Pending
          </h2>
          <p className="text-[26px] lg:text-[34px] leading-[32px] lg:leading-[40px] tracking-[-0.025em] font-semibold text-warning tabular-nums">
            {r1Totals.pendingCount}
          </p>
          <p className="text-[13px] text-text-secondary">
            Awaiting submission
          </p>
        </article>
      </section>

      {/* Judge Breakdown + Detail Inspector */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 apple-card rounded-[20px] overflow-hidden">
          <header className="px-6 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[19px] tracking-[-0.015em] font-semibold text-on-surface">
              {eventState.partitionMode === 'enabled'
                ? 'Partition Breakdown'
                : 'Judge Breakdown'}
            </h2>
            <span className="text-[12px] font-medium text-text-secondary">
              Select a row to inspect teams
            </span>
          </header>

          <div className="divide-y divide-white/[0.08]">
            {rows.map((row) => {
              const isSelected = activeDetail?.key === row.key;
              const isDone = row.pct === 100 && row.teams.length > 0;

              return (
                <button
                  key={row.key}
                  type="button"
                  onClick={() => setSelectedKey(row.key)}
                  className={`w-full text-left px-6 py-4 transition-colors duration-150 flex flex-col gap-2.5 ${
                    isSelected ? 'bg-white/[0.08]' : 'hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-[16px] font-medium text-on-surface tracking-[-0.01em]">
                        {row.title}
                      </p>
                      <p className="text-[13px] text-text-secondary tabular-nums mt-0.5">
                        {row.subtitle} · {row.completed.length} completed,{' '}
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

        {activeDetail && (
          <aside className="apple-card rounded-[20px] p-6 flex flex-col gap-4">
            <header className="pb-3 border-b border-white/[0.08]">
              <p className="text-[12px] font-medium text-text-secondary">
                Inspector Detail
              </p>
              <h2 className="text-[19px] tracking-[-0.015em] font-semibold text-on-surface mt-0.5">
                {activeDetail.shortTitle}
              </h2>
            </header>

            <div className="flex flex-col gap-2">
              <p className="text-[12px] font-semibold text-warning">
                Pending Teams ({activeDetail.pending.length})
              </p>
              {activeDetail.pending.length === 0 ? (
                <p className="text-[13px] text-text-secondary py-2">
                  All assigned teams have been submitted.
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
                      <ChevronRight className="w-3.5 h-3.5 text-warning shrink-0 ml-2" />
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
