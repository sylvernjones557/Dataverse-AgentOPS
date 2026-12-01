import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useEvaluation } from '../context/EvaluationContext';
import { formatPercent } from '../utils/scoring';

export function PartitionsView() {
  const { state, generatePartitions, reassignPartitionJudge } = useEvaluation();

  const [totalTeamsInput, setTotalTeamsInput] = useState<number>(
    state.teams.length
  );
  const [partitionCountInput, setPartitionCountInput] = useState<number>(
    state.partitions.length
  );
  const [pendingJudges, setPendingJudges] = useState<Record<string, string>>({});

  useEffect(() => {
    setTotalTeamsInput(state.teams.length);
    setPartitionCountInput(state.partitions.length);
    const map: Record<string, string> = {};
    for (const p of state.partitions) {
      map[p.id] = p.judgeId;
    }
    setPendingJudges(map);
  }, [state.teams.length, state.partitions]);

  return (
    <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-9 max-w-6xl w-full flex flex-col gap-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[26px] lg:text-[32px] leading-[32px] lg:leading-[38px] tracking-[-0.025em] font-semibold text-on-surface">
            Partition Management
          </h1>
          <p className="text-[14px] lg:text-[15px] text-text-secondary">
            Distribute teams sequentially by Team ID and assign Round 1 judges.
          </p>
        </div>
        <span className="text-[12px] font-medium text-text-secondary">
          History preserved after Round 1 closes
        </span>
      </section>

      {/* Configuration Bar */}
      <section className="apple-card rounded-[20px] p-5 lg:p-6 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-medium text-text-secondary">
            Total Teams
          </span>
          <input
            type="number"
            min={1}
            max={48}
            value={totalTeamsInput}
            onChange={(e) =>
              setTotalTeamsInput(
                Math.max(1, Math.min(48, Number(e.target.value) || 1))
              )
            }
            className="min-h-10 px-3 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.09] text-[14px] tabular-nums focus:border-[#0A84FF] focus:ring-2 focus:ring-[#0A84FF]/30 focus:outline-none transition-all"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-medium text-text-secondary">
            Number of Partitions
          </span>
          <input
            type="number"
            min={1}
            max={12}
            value={partitionCountInput}
            onChange={(e) =>
              setPartitionCountInput(
                Math.max(1, Math.min(12, Number(e.target.value) || 1))
              )
            }
            className="min-h-10 px-3 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.09] text-[14px] tabular-nums focus:border-[#0A84FF] focus:ring-2 focus:ring-[#0A84FF]/30 focus:outline-none transition-all"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-medium text-text-secondary">
            Available Judges
          </span>
          <input
            type="text"
            readOnly
            value={`${state.judges.length} Judges Registered`}
            className="min-h-10 px-3 rounded-[10px] bg-white/[0.04] text-text-secondary border border-white/[0.06] text-[14px] focus:outline-none"
          />
        </label>

        <button
          type="button"
          onClick={() => generatePartitions(totalTeamsInput, partitionCountInput)}
          className="apple-btn-primary min-h-10 px-4 rounded-[11px] text-[14px] font-semibold whitespace-nowrap"
        >
          Generate Partitions
        </button>
      </section>

      {/* Partition Cards */}
      <section
        aria-label="Round 1 partitions"
        className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch"
      >
        {state.partitions.map((partition) => {
          const teams = state.teams
            .filter((t) => t.partitionId === partition.id)
            .sort((a, b) => a.id.localeCompare(b.id));
          const done = teams.filter((t) => t.round1Status === 'Evaluated').length;
          const pending = teams.length - done;
          const pct = teams.length > 0 ? (done / teams.length) * 100 : 0;
          const rangeText =
            teams.length > 0
              ? teams.length === 1
                ? teams[0].id
                : `${teams[0].id} to ${teams[teams.length - 1].id}`
              : 'Unassigned';

          const selectedJudgeId = pendingJudges[partition.id] ?? partition.judgeId;

          return (
            <article
              key={partition.id}
              className="apple-card rounded-[20px] p-6 flex flex-col justify-between gap-4 h-full"
            >
              <div className="flex flex-col gap-4">
                <header className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-[19px] tracking-[-0.015em] font-semibold text-on-surface">
                      {partition.name}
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

                <div className="grid grid-cols-3 gap-2 bg-black/45 rounded-[12px] p-3 border border-white/[0.07]">
                  <div>
                    <p className="text-[11px] font-medium text-text-secondary">
                      Assigned
                    </p>
                    <p className="text-[17px] font-semibold text-on-surface tabular-nums">
                      {teams.length}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-text-secondary">
                      Done
                    </p>
                    <p className="text-[17px] font-semibold text-success tabular-nums">
                      {done}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-text-secondary">
                      Pending
                    </p>
                    <p
                      className={`text-[17px] font-semibold tabular-nums ${
                        pending > 0 ? 'text-warning' : 'text-on-surface'
                      }`}
                    >
                      {pending}
                    </p>
                  </div>
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-medium text-text-secondary">
                    Assigned Judge
                  </span>
                  <div className="relative">
                    <select
                      value={selectedJudgeId}
                      onChange={(e) =>
                        setPendingJudges((prev) => ({
                          ...prev,
                          [partition.id]: e.target.value,
                        }))
                      }
                      className="appearance-none w-full min-h-10 pl-3 pr-9 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.09] text-[14px] focus:border-[#0A84FF] focus:ring-2 focus:ring-[#0A84FF]/30 focus:outline-none cursor-pointer"
                    >
                      {state.judges.map((j) => (
                        <option key={j.id} value={j.id} className="bg-[#1C1C1E]">
                          {j.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#8E8E93] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </label>
              </div>

              <footer className="pt-3 border-t border-white/[0.08] flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => reassignPartitionJudge(partition.id, selectedJudgeId)}
                  className="apple-btn-secondary min-h-9 px-3.5 rounded-[10px] text-[12.5px] font-medium"
                >
                  Reassign Judge
                </button>
              </footer>
            </article>
          );
        })}
      </section>
    </main>
  );
}
