import { useMemo } from 'react';
import { useEvaluation } from '../context/EvaluationContext';
import { formatScore, sortTeamsByRound1, sumRound1 } from '../utils/scoring';

export function ShortlistingView() {
  const { state, navigate, toggleShortlist, confirmShortlist } = useEvaluation();

  const rankedTeams = useMemo(() => sortTeamsByRound1(state.teams), [state.teams]);
  const shortlistedCount = state.teams.filter((t) => t.shortlisted).length;

  return (
    <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-9 max-w-6xl w-full flex flex-col gap-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[26px] lg:text-[32px] leading-[32px] lg:leading-[38px] tracking-[-0.025em] font-semibold text-on-surface">
            Round 1 Results
          </h1>
          <p className="text-[14px] lg:text-[15px] text-text-secondary">
            THINK-2-FLOW evaluation. Toggle teams to include in Round 2 · All Round 1 records are preserved permanently.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            confirmShortlist();
            navigate('agentxec');
          }}
          disabled={shortlistedCount === 0}
          className="apple-btn-primary min-h-10 px-4 rounded-[11px] text-[14px] font-semibold disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap"
        >
          Confirm Shortlist ({shortlistedCount})
        </button>
      </section>

      {/* Comparison Table */}
      <section className="apple-card rounded-[20px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] bg-white/[0.03]">
                <th scope="col" className="py-3 px-4 text-[12px] font-medium text-text-secondary">
                  Rank
                </th>
                <th scope="col" className="py-3 px-4 text-[12px] font-medium text-text-secondary">
                  Team ID
                </th>
                <th scope="col" className="py-3 px-4 text-[12px] font-medium text-text-secondary">
                  Team Name
                </th>
                <th scope="col" className="py-3 px-4 text-[12px] font-medium text-text-secondary">
                  Problem
                </th>
                <th scope="col" className="py-3 px-3 text-[12px] font-medium text-text-secondary text-right">
                  Underst.
                </th>
                <th scope="col" className="py-3 px-3 text-[12px] font-medium text-text-secondary text-right">
                  Arch.
                </th>
                <th scope="col" className="py-3 px-3 text-[12px] font-medium text-text-secondary text-right">
                  Logic
                </th>
                <th scope="col" className="py-3 px-3 text-[12px] font-medium text-text-secondary text-right">
                  Feasib.
                </th>
                <th scope="col" className="py-3 px-3 text-[12px] font-medium text-text-secondary text-right">
                  Clarity
                </th>
                <th scope="col" className="py-3 px-4 text-[12px] font-medium text-text-secondary text-right">
                  Total / 50
                </th>
                <th scope="col" className="py-3 px-4 text-[12px] font-medium text-text-secondary">
                  Shortlist
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.07]">
              {rankedTeams.map((team, idx) => {
                const isPending = team.round1Status === 'Pending';
                const total = sumRound1(team.round1Scores);

                return (
                  <tr
                    key={team.id}
                    className="hover:bg-white/[0.04] transition-colors duration-150"
                  >
                    <td className="py-3.5 px-4 text-[14px] text-text-secondary tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => navigate('evaluate-r1', team.id)}
                        className="font-mono text-[13px] font-medium text-[#0A84FF] hover:underline"
                      >
                        {team.id}
                      </button>
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => navigate('evaluate-r1', team.id)}
                        className="text-[14px] font-medium text-on-surface hover:text-[#0A84FF] transition-colors text-left"
                      >
                        {team.name}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[13px] text-text-secondary">
                      {team.problemCode}
                    </td>
                    <td className="py-3.5 px-3 text-[14px] text-text-secondary text-right tabular-nums">
                      {isPending ? '—' : formatScore(team.round1Scores.understanding)}
                    </td>
                    <td className="py-3.5 px-3 text-[14px] text-text-secondary text-right tabular-nums">
                      {isPending ? '—' : formatScore(team.round1Scores.architecture)}
                    </td>
                    <td className="py-3.5 px-3 text-[14px] text-text-secondary text-right tabular-nums">
                      {isPending ? '—' : formatScore(team.round1Scores.logic)}
                    </td>
                    <td className="py-3.5 px-3 text-[14px] text-text-secondary text-right tabular-nums">
                      {isPending ? '—' : formatScore(team.round1Scores.feasibility)}
                    </td>
                    <td className="py-3.5 px-3 text-[14px] text-text-secondary text-right tabular-nums">
                      {isPending ? '—' : formatScore(team.round1Scores.clarity)}
                    </td>
                    <td className="py-3.5 px-4 text-[16px] font-semibold text-on-surface text-right tabular-nums">
                      {isPending ? '—' : formatScore(total)}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        {/* Authentic iOS / macOS Switch */}
                        <button
                          type="button"
                          role="switch"
                          aria-checked={team.shortlisted}
                          aria-label={`Shortlist ${team.name}`}
                          onClick={() => toggleShortlist(team.id)}
                          className={`relative inline-flex h-[24px] w-[42px] shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A84FF] ${
                            team.shortlisted ? 'bg-success' : 'bg-[#3A3A3C]'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`pointer-events-none inline-block h-[20px] w-[20px] transform rounded-full bg-white shadow-[0_2px_4px_rgba(0,0,0,0.35)] transition duration-200 ease-in-out ${
                              team.shortlisted ? 'translate-x-[18px]' : 'translate-x-0'
                            }`}
                          />
                        </button>
                        <span
                          className={`text-[12.5px] font-medium whitespace-nowrap ${
                            team.shortlisted ? 'text-success' : 'text-text-secondary'
                          }`}
                        >
                          {team.shortlisted ? 'Shortlisted' : 'Not Selected'}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
