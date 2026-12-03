import { isTeamEligible } from '../utils/teamEligibility';
import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useEvaluation } from '../context/EvaluationContext';
import {
  compareTeamIds,
  formatScore,
  getTeamRound1Summary,
} from '../utils/scoring';

export function ShortlistingView() {
  const {
    teams,
    eventState,
    activeJudges,
    partitions,
    evaluations,
    navigate,
    toggleShortlist,
    confirmShortlist,
  } = useEvaluation();

  const [filter, setFilter] = useState<'all' | 'selected' | 'not_selected' | 'pending'>('all');
  const [search, setSearch] = useState('');

  const activeTeams = useMemo(
    () =>
      teams
        .filter(isTeamEligible)
        .sort((a, b) => compareTeamIds(a.id, b.id)),
    [teams]
  );

  const rankedRows = useMemo(() => {
    return activeTeams
      .map((team) => ({
        team,
        summary: getTeamRound1Summary(
          team,
          eventState,
          activeJudges,
          partitions,
          evaluations
        ),
      }))
      .sort((a, b) => {
        const sA = a.summary.officialScore ?? -1;
        const sB = b.summary.officialScore ?? -1;
        if (sB !== sA) return sB - sA;
        return compareTeamIds(a.team.id, b.team.id);
      });
  }, [activeTeams, eventState, activeJudges, partitions, evaluations]);

  const shortlistedCount = activeTeams.filter((t) => t.shortlisted).length;
  const notSelectedCount = activeTeams.length - shortlistedCount;
  const pendingEvalCount = rankedRows.filter((r) => !r.summary.isComplete).length;

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rankedRows.filter(({ team, summary }) => {
      const matchesSearch =
        !q ||
        team.id.toLowerCase().includes(q) ||
        team.name.toLowerCase().includes(q) ||
        team.problemCode.toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (filter === 'selected') return team.shortlisted;
      if (filter === 'not_selected') return !team.shortlisted;
      if (filter === 'pending') return !summary.isComplete;
      return true;
    });
  }, [rankedRows, filter, search]);

  return (
    <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-9 max-w-6xl w-full flex flex-col gap-5 lg:gap-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[26px] lg:text-[32px] leading-[32px] lg:leading-[38px] tracking-[-0.025em] font-semibold text-on-surface">
            Round 1 Shortlisting Review
          </h1>
          <p className="text-[14px] lg:text-[15px] text-text-secondary">
            Compare judge-wise Round 1 scores and recommendations side-by-side. Non-selected teams are always preserved.
          </p>
        </div>

        <button
          type="button"
          onClick={async () => {
            await confirmShortlist();
            navigate('agentxec');
          }}
          disabled={shortlistedCount === 0}
          className="apple-btn-primary min-h-10 px-4 rounded-[11px] text-[14px] font-semibold disabled:opacity-45 whitespace-nowrap shrink-0"
        >
          Confirm Shortlist ({shortlistedCount})
        </button>
      </section>

      {/* Summary Metrics */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <article className="apple-card rounded-[16px] p-4">
          <p className="text-[12px] font-medium text-text-secondary">Registered</p>
          <p className="text-[24px] font-semibold text-on-surface tabular-nums mt-0.5">
            {activeTeams.length}
          </p>
        </article>
        <article className="apple-card rounded-[16px] p-4">
          <p className="text-[12px] font-medium text-text-secondary">Selected</p>
          <p className="text-[24px] font-semibold text-success tabular-nums mt-0.5">
            {shortlistedCount}
          </p>
        </article>
        <article className="apple-card rounded-[16px] p-4">
          <p className="text-[12px] font-medium text-text-secondary">Not Selected</p>
          <p className="text-[24px] font-semibold text-on-surface tabular-nums mt-0.5">
            {notSelectedCount}
          </p>
        </article>
        <article className="apple-card rounded-[16px] p-4">
          <p className="text-[12px] font-medium text-text-secondary">Pending Evals</p>
          <p className="text-[24px] font-semibold text-warning tabular-nums mt-0.5">
            {pendingEvalCount}
          </p>
        </article>
      </section>

      {/* Search & Decision Filter Bar */}
      <section className="apple-card rounded-[16px] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex items-center w-full sm:max-w-xs">
          <Search
            className="w-4 h-4 text-[#98989D] absolute left-3 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by ID, team, or problem..."
            aria-label="Filter shortlisted candidates"
            className="w-full min-h-10 pl-9 pr-3 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[13.5px] placeholder:text-[#98989D] focus:border-[#0A84FF] focus:outline-none"
          />
        </div>

        <div
          className="flex items-center overflow-x-auto no-scrollbar bg-white/[0.07] border border-white/[0.06] rounded-[9px] p-[2.5px]"
          role="group"
          aria-label="Filter candidates by status"
        >
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'selected', label: 'Selected' },
              { id: 'not_selected', label: 'Not Selected' },
              { id: 'pending', label: 'Pending' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`px-3 py-1.5 rounded-[7px] text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === item.id
                  ? 'bg-[#3A3A3C] text-white shadow'
                  : 'text-text-secondary hover:text-on-surface'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      {/* Mobile Inset Grouped Review Cards (Zero Horizontal Scroll) */}
      <section className="md:hidden flex flex-col gap-3" aria-label="Candidate review list">
        {filteredRows.length === 0 ? (
          <div className="apple-card rounded-[18px] p-8 text-center text-[14px] text-text-secondary">
            No teams match your current filter.
          </div>
        ) : (
          filteredRows.map(({ team, summary }, idx) => (
            <article
              key={team.id}
              className="apple-card rounded-[18px] p-4 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => navigate('evaluate-r1', team.id)}
                  className="text-left min-w-0"
                >
                  <div className="flex items-center gap-2 text-[12px] font-medium">
                    <span className="text-text-secondary tabular-nums">#{idx + 1}</span>
                    <span className="font-mono text-[#0A84FF]">{team.id}</span>
                    <span className="font-mono text-text-secondary">
                      · {team.problemCode || 'No Chit'}
                    </span>
                  </div>
                  <h2 className="text-[16px] font-semibold text-on-surface truncate mt-0.5">
                    {team.name}
                  </h2>
                </button>
                <div className="text-right shrink-0">
                  <p className="text-[11px] text-text-secondary">R1 Official</p>
                  <p className="text-[18px] font-semibold text-on-surface tabular-nums">
                    {summary.officialScore === null
                      ? 'Pending'
                      : `${formatScore(summary.officialScore)} / 50`}
                  </p>
                </div>
              </div>

              <div className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
                {activeJudges.map((judge) => {
                  const isExpected = summary.expectedJudgeIds.includes(judge.id);
                  const rec = summary.judgeRecords.find((r) => r.judgeId === judge.id);
                  return (
                    <div
                      key={judge.id}
                      className="py-2 flex items-center justify-between text-[13px]"
                    >
                      <span className="text-text-secondary">{judge.shortName}</span>
                      {!isExpected ? (
                        <span className="text-[#98989D]">Other Partition</span>
                      ) : !rec ? (
                        <span className="text-warning font-medium">Pending</span>
                      ) : (
                        <span className="font-medium text-on-surface tabular-nums">
                          {formatScore(rec.total)} ·{' '}
                          <span
                            className={
                              rec.status === 'Draft'
                                ? 'text-[#64D2FF]'
                                : rec.recommendation === 'Shortlist'
                                ? 'text-success'
                                : rec.recommendation === 'Hold'
                                ? 'text-warning'
                                : 'text-text-secondary'
                            }
                          >
                            {rec.status === 'Draft'
                              ? 'Draft'
                              : rec.recommendation || 'Submitted'}
                          </span>
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between">
                <span
                  className={`text-[13px] font-semibold ${
                    team.shortlisted ? 'text-success' : 'text-text-secondary'
                  }`}
                >
                  {team.shortlisted ? 'Selected for Round 2' : 'Not Selected'}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={team.shortlisted}
                  aria-label={`Shortlist ${team.name}`}
                  onClick={() => toggleShortlist(team.id)}
                  className={`relative inline-flex h-[28px] w-[48px] shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                    team.shortlisted ? 'bg-success' : 'bg-[#3A3A3C]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none inline-block h-[24px] w-[24px] transform rounded-full bg-white shadow transition ${
                      team.shortlisted ? 'translate-x-[20px]' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </article>
          ))
        )}
      </section>

      {/* Desktop Central Review Table */}
      <section className="hidden md:block apple-card rounded-[20px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] bg-white/[0.03]">
                <th className="py-3 px-4 text-[12px] font-medium text-text-secondary">
                  Rank
                </th>
                <th className="py-3 px-4 text-[12px] font-medium text-text-secondary">
                  Team ID
                </th>
                <th className="py-3 px-4 text-[12px] font-medium text-text-secondary">
                  Team Name
                </th>
                <th className="py-3 px-4 text-[12px] font-medium text-text-secondary">
                  Problem
                </th>
                {activeJudges.map((judge) => (
                  <th
                    key={judge.id}
                    className="py-3 px-4 text-[12px] font-medium text-text-secondary"
                  >
                    {judge.shortName} (Score · Rec)
                  </th>
                ))}
                <th className="py-3 px-4 text-[12px] font-medium text-text-secondary text-right">
                  R1 Official / 50
                </th>
                <th className="py-3 px-4 text-[12px] font-medium text-text-secondary">
                  Decision
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.07]">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6 + activeJudges.length}
                    className="py-10 px-4 text-center text-[14px] text-text-secondary"
                  >
                    No teams match your current filter.
                  </td>
                </tr>
              ) : (
                filteredRows.map(({ team, summary }, idx) => (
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
                        className="text-[14px] font-medium text-on-surface hover:text-[#0A84FF] text-left"
                      >
                        {team.name}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[13px] text-text-secondary">
                      {team.problemCode || '—'}
                    </td>

                    {activeJudges.map((judge) => {
                      const isExpected = summary.expectedJudgeIds.includes(judge.id);
                      if (!isExpected) {
                        return (
                          <td
                            key={judge.id}
                            className="py-3.5 px-4 text-[12.5px] text-[#98989D]"
                          >
                            Other Partition
                          </td>
                        );
                      }
                      const rec = summary.judgeRecords.find(
                        (r) => r.judgeId === judge.id
                      );
                      if (!rec) {
                        return (
                          <td
                            key={judge.id}
                            className="py-3.5 px-4 text-[12.5px] text-warning font-medium"
                          >
                            Pending
                          </td>
                        );
                      }
                      return (
                        <td key={judge.id} className="py-3.5 px-4 text-[13px]">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-on-surface tabular-nums">
                              {formatScore(rec.total)}
                            </span>
                            <span
                              className={`text-[11.5px] font-medium px-2 py-0.5 rounded-[6px] ${
                                rec.status === 'Draft'
                                  ? 'bg-[#0A84FF]/15 text-[#64D2FF]'
                                  : rec.recommendation === 'Shortlist'
                                  ? 'bg-success/15 text-success'
                                  : rec.recommendation === 'Hold'
                                  ? 'bg-warning/15 text-warning'
                                  : 'bg-white/[0.07] text-text-secondary'
                              }`}
                            >
                              {rec.status === 'Draft'
                                ? 'Draft'
                                : rec.recommendation || 'Submitted'}
                            </span>
                          </div>
                        </td>
                      );
                    })}

                    <td className="py-3.5 px-4 text-[16px] font-semibold text-on-surface text-right tabular-nums">
                      {summary.officialScore === null
                        ? 'Pending'
                        : formatScore(summary.officialScore)}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={team.shortlisted}
                          aria-label={`Shortlist ${team.name}`}
                          onClick={() => toggleShortlist(team.id)}
                          className={`relative inline-flex h-[24px] w-[42px] shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                            team.shortlisted ? 'bg-success' : 'bg-[#3A3A3C]'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`pointer-events-none inline-block h-[20px] w-[20px] transform rounded-full bg-white shadow transition ${
                              team.shortlisted ? 'translate-x-[18px]' : 'translate-x-0'
                            }`}
                          />
                        </button>
                        <span
                          className={`text-[12.5px] font-medium whitespace-nowrap ${
                            team.shortlisted ? 'text-success' : 'text-text-secondary'
                          }`}
                        >
                          {team.shortlisted ? 'Selected' : 'Not Selected'}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
