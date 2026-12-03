import { isTeamEligible } from '../utils/teamEligibility';
import { useEffect, useState } from 'react';
import { ChevronDown, Lock } from 'lucide-react';
import { useEvaluation } from '../context/EvaluationContext';
import { PartitionMode } from '../types/evaluation';
import {
  compareTeamIds,
  formatPercent,
  getTeamRound1Summary,
} from '../utils/scoring';

export function PartitionsView() {
  const {
    teams,
    eventState,
    activeJudges,
    partitions,
    evaluations,
    configureRound1AndPartitions,
  } = useEvaluation();

  const [modeInput, setModeInput] = useState<PartitionMode>(
    eventState.partitionMode
  );
  const [partitionCountInput, setPartitionCountInput] = useState<number>(
    eventState.partitionCount
  );
  const [judgeMap, setJudgeMap] = useState<Record<'p1' | 'p2', string>>({
    p1: partitions.find((p) => p.id === 'p1')?.judgeId ?? activeJudges[0]?.id ?? 'j1',
    p2: partitions.find((p) => p.id === 'p2')?.judgeId ?? activeJudges[1]?.id ?? activeJudges[0]?.id ?? 'j1',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setModeInput(eventState.partitionMode);
    setPartitionCountInput(
      activeJudges.length <= 1 ? 1 : Math.min(2, eventState.partitionCount)
    );
    setJudgeMap({
      p1:
        partitions.find((p) => p.id === 'p1')?.judgeId ??
        activeJudges[0]?.id ??
        'j1',
      p2:
        partitions.find((p) => p.id === 'p2')?.judgeId ??
        activeJudges[1]?.id ??
        activeJudges[0]?.id ??
        'j1',
    });
  }, [eventState.partitionMode, eventState.partitionCount, partitions, activeJudges]);

  const maxPartitions = activeJudges.length <= 1 ? 1 : 2;
  const effectivePartitionCount =
    modeInput === 'disabled'
      ? 1
      : Math.min(maxPartitions, Math.max(1, partitionCountInput));
  const isLocked = eventState.round1Status === 'completed';

  const activeTeams = [...teams]
    .filter(isTeamEligible)
    .sort((a, b) => compareTeamIds(a.id, b.id));

  return (
    <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-9 max-w-6xl w-full flex flex-col gap-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[26px] lg:text-[32px] leading-[32px] lg:leading-[38px] tracking-[-0.025em] font-semibold text-on-surface">
            Round 1 Mode &amp; Partitions
          </h1>
          <p className="text-[14px] lg:text-[15px] text-text-secondary">
            Configure Partition Mode (max 2 partitions, sequential by Team ID) or Unified Mode across active judges.
          </p>
        </div>

        {isLocked && (
          <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-text-secondary">
            <Lock className="w-3.5 h-3.5" />
            Round 1 Completed · History Preserved
          </span>
        )}
      </section>

      {/* Mode & Distribution Controls */}
      <section className="apple-card rounded-[20px] p-5 lg:p-6 flex flex-col gap-5">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div className="flex flex-col gap-1.5 md:col-span-2">
            <span className="text-[12px] font-medium text-text-secondary">
              Round 1 Evaluation Mode
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 bg-white/[0.07] border border-white/[0.08] rounded-[10px] p-1">
              <button
                type="button"
                disabled={isLocked}
                onClick={() => setModeInput('enabled')}
                className={`min-h-9 py-2 px-3 rounded-[8px] text-[13px] font-medium whitespace-nowrap transition-all disabled:opacity-50 ${
                  modeInput === 'enabled'
                    ? 'bg-[#3A3A3C] text-white shadow'
                    : 'text-text-secondary hover:text-on-surface'
                }`}
              >
                Partition Mode Enabled
              </button>
              <button
                type="button"
                disabled={isLocked}
                onClick={() => setModeInput('disabled')}
                className={`min-h-9 py-2 px-3 rounded-[8px] text-[13px] font-medium whitespace-nowrap transition-all disabled:opacity-50 ${
                  modeInput === 'disabled'
                    ? 'bg-[#3A3A3C] text-white shadow'
                    : 'text-text-secondary hover:text-on-surface'
                }`}
              >
                Partition Mode Disabled
              </button>
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium text-text-secondary">
              Partitions (Max {maxPartitions})
            </span>
            <div className="relative">
              <select
                disabled={isLocked || modeInput === 'disabled' || maxPartitions === 1}
                value={effectivePartitionCount}
                onChange={(e) => setPartitionCountInput(Number(e.target.value))}
                className="appearance-none w-full min-h-10 pl-3 pr-9 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.09] text-[14px] focus:border-[#0A84FF] focus:outline-none disabled:opacity-50"
              >
                <option value={1} className="bg-[#1C1C1E]">
                  1 Partition
                </option>
                {maxPartitions === 2 && (
                  <option value={2} className="bg-[#1C1C1E]">
                    2 Partitions
                  </option>
                )}
              </select>
              <ChevronDown className="w-4 h-4 text-[#98989D] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </label>

          <button
            type="button"
            disabled={isLocked || saving}
            onClick={async () => {
              setSaving(true);
              try {
                await configureRound1AndPartitions({
                  partitionMode: modeInput,
                  partitionCount: effectivePartitionCount,
                  partitionJudgeMap: judgeMap,
                });
              } finally {
                setSaving(false);
              }
            }}
            className="apple-btn-primary min-h-10 px-4 rounded-[11px] text-[14px] font-semibold whitespace-nowrap disabled:opacity-45"
          >
            {saving ? 'Applying...' : 'Apply Configuration'}
          </button>
        </div>

        <p className="text-[13px] text-text-secondary">
          {modeInput === 'enabled'
            ? activeJudges.length === 1
              ? `1 active judge configured (${activeJudges[0].name}): only 1 partition is permitted.`
              : `${activeTeams.length} active teams will be distributed sequentially by Team ID across ${effectivePartitionCount} ${effectivePartitionCount === 1 ? 'partition' : 'partitions'}.`
            : `Unified Mode: ${activeJudges.length} active ${activeJudges.length === 1 ? 'judge evaluates' : 'judges independently evaluate'} every team (${activeTeams.length * activeJudges.length} total evaluations).`}
        </p>
      </section>

      {/* Partition Cards or Unified Preview */}
      {eventState.partitionMode === 'disabled' && modeInput === 'disabled' ? (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeJudges.map((judge) => {
            const done = activeTeams.filter((t) =>
              evaluations.some(
                (e) =>
                  e.round === 'round1' &&
                  e.teamId === t.id &&
                  e.judgeId === judge.id &&
                  e.status === 'Submitted'
              )
            ).length;
            const pending = activeTeams.length - done;
            const pct =
              activeTeams.length > 0 ? (done / activeTeams.length) * 100 : 0;

            return (
              <article
                key={judge.id}
                className="apple-card rounded-[20px] p-6 flex flex-col gap-4"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-[19px] font-semibold text-on-surface">
                      {judge.name}
                    </h2>
                    <p className="text-[13px] text-text-secondary">
                      Unified Scope · All {activeTeams.length} Teams
                    </p>
                  </div>
                  <span
                    className={`text-[14px] font-semibold tabular-nums ${
                      pct === 100 ? 'text-success' : 'text-warning'
                    }`}
                  >
                    {formatPercent(pct)}
                  </span>
                </div>
                <div className="grid grid-cols-3 divide-x divide-white/[0.08] py-2.5 border-y border-white/[0.08]">
                  <div className="pr-3">
                    <p className="text-[11px] text-text-secondary">Assigned</p>
                    <p className="text-[17px] font-semibold text-on-surface tabular-nums mt-0.5">
                      {activeTeams.length}
                    </p>
                  </div>
                  <div className="px-3">
                    <p className="text-[11px] text-text-secondary">Done</p>
                    <p className="text-[17px] font-semibold text-success tabular-nums mt-0.5">
                      {done}
                    </p>
                  </div>
                  <div className="pl-3">
                    <p className="text-[11px] text-text-secondary">Pending</p>
                    <p className="text-[17px] font-semibold text-warning tabular-nums mt-0.5">
                      {pending}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <section
          aria-label="Round 1 partitions"
          className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch"
        >
          {(['p1', 'p2'] as const)
            .slice(0, effectivePartitionCount)
            .map((pid, idx) => {
              const partTeams = activeTeams.filter((t) => t.partitionId === pid);
              const done = partTeams.filter((t) => {
                const summary = getTeamRound1Summary(
                  t,
                  eventState,
                  activeJudges,
                  partitions,
                  evaluations
                );
                return summary.isComplete;
              }).length;
              const pending = partTeams.length - done;
              const pct =
                partTeams.length > 0 ? (done / partTeams.length) * 100 : 0;
              const rangeText =
                partTeams.length > 0
                  ? partTeams.length === 1
                    ? partTeams[0].id
                    : `${partTeams[0].id} to ${partTeams[partTeams.length - 1].id}`
                  : 'No teams assigned';

              return (
                <article
                  key={pid}
                  className="apple-card rounded-[20px] p-6 flex flex-col justify-between gap-4 h-full"
                >
                  <div className="flex flex-col gap-4">
                    <header className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-[19px] tracking-[-0.015em] font-semibold text-on-surface">
                          Partition {idx + 1}
                        </h2>
                        <p className="font-mono text-[13px] font-medium text-[#0A84FF] mt-0.5">
                          {rangeText}
                        </p>
                      </div>
                      <span
                        className={`text-[14px] font-semibold tabular-nums ${
                          pct === 100 ? 'text-success' : 'text-warning'
                        }`}
                      >
                        {formatPercent(pct)}
                      </span>
                    </header>

                    <div className="grid grid-cols-3 divide-x divide-white/[0.08] py-2.5 border-y border-white/[0.08]">
                      <div className="pr-3">
                        <p className="text-[11px] font-medium text-text-secondary">
                          Assigned
                        </p>
                        <p className="text-[17px] font-semibold text-on-surface tabular-nums mt-0.5">
                          {partTeams.length}
                        </p>
                      </div>
                      <div className="px-3">
                        <p className="text-[11px] font-medium text-text-secondary">
                          Done
                        </p>
                        <p className="text-[17px] font-semibold text-success tabular-nums mt-0.5">
                          {done}
                        </p>
                      </div>
                      <div className="pl-3">
                        <p className="text-[11px] font-medium text-text-secondary">
                          Pending
                        </p>
                        <p
                          className={`text-[17px] font-semibold tabular-nums mt-0.5 ${
                            pending > 0 ? 'text-warning' : 'text-on-surface'
                          }`}
                        >
                          {pending}
                        </p>
                      </div>
                    </div>

                    <label className="flex flex-col gap-1.5">
                      <span className="text-[12px] font-medium text-text-secondary">
                        Assigned Active Judge
                      </span>
                      <div className="relative">
                        <select
                          disabled={isLocked}
                          value={judgeMap[pid]}
                          onChange={(e) =>
                            setJudgeMap((prev) => ({
                              ...prev,
                              [pid]: e.target.value,
                            }))
                          }
                          className="appearance-none w-full min-h-10 pl-3 pr-9 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.09] text-[14px] focus:border-[#0A84FF] focus:outline-none cursor-pointer disabled:opacity-50"
                        >
                          {activeJudges.map((j) => (
                            <option key={j.id} value={j.id} className="bg-[#1C1C1E]">
                              {j.name} {j.email ? `(${j.email})` : ''}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-[#8E8E93] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </label>
                  </div>
                </article>
              );
            })}
        </section>
      )}
    </main>
  );
}
