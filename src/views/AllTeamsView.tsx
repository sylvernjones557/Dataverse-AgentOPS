import { useMemo, useState } from 'react';
import { ArrowUpDown, Printer, Search, Trophy } from 'lucide-react';
import { useEvaluation } from '../context/EvaluationContext';
import { formatScore, getTeamFinalSummary } from '../utils/scoring';

type SortKey =
  | 'teamId'
  | 'name'
  | 'collegeName'
  | 'problemCode'
  | 'r1'
  | 'r2'
  | 'final';

export function AllTeamsView() {
  const {
    teams,
    evaluations,
    eventState,
    activeJudges,
    partitions,
    navigate,
  } = useEvaluation();

  const [search, setSearch] = useState('');
  const [onlyShortlisted, setOnlyShortlisted] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('teamId');
  const [ascending, setAscending] = useState(true);

  const rows = useMemo(() => {
    const ranked = teams
      .map((team) => {
        const summary = getTeamFinalSummary(
          team,
          eventState,
          activeJudges,
          partitions,
          evaluations
        );
        return {
          team,
          r1: summary.r1,
          r2: summary.r2,
          final: summary.combinedScore,
          partition: partitions.find((p) => p.id === team.partitionId)?.name ?? '—',
          r1JudgeScores: summary.r1.judgeRecords
            .map((record) => `${record.judgeId.toUpperCase()}: ${formatScore(record.total)}`)
            .join(' · ') || '—',
          r2JudgeScores: summary.r2.judgeRecords
            .map((record) => `${record.judgeId.toUpperCase()}: ${formatScore(record.total)}`)
            .join(' · ') || '—',
        };
      });

    const orderedScores = ranked
      .map((r) => r.final)
      .filter((v): v is number => v !== null)
      .sort((a, b) => b - a);

    return ranked.map((row) => ({
      ...row,
      rank: row.final === null ? null : orderedScores.indexOf(row.final) + 1,
    }));
  }, [teams, evaluations, eventState, activeJudges, partitions]);

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = rows.filter((r) => {
      if (onlyShortlisted && !r.team.shortlisted) return false;
      if (!q) return true;
      return [r.team.id, r.team.name, r.team.collegeName, r.team.problemCode, r.team.members.join(' ')]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
    const value = (r: (typeof filtered)[number]): string | number => {
      switch (sortKey) {
        case 'name':
          return r.team.name.toLowerCase();
        case 'collegeName':
          return (r.team.collegeName ?? '').toLowerCase();
        case 'problemCode':
          return r.team.problemCode || '';
        case 'r1':
          return r.r1.officialScore ?? -1;
        case 'r2':
          return r.r2.officialScore ?? -1;
        case 'final':
          return r.final ?? -1;
        default:
          return r.team.id.toLowerCase();
      }
    };
    return [...filtered].sort((a, b) => {
      const av = value(a);
      const bv = value(b);
      const cmp = typeof av === 'number' && typeof bv === 'number'
        ? av - bv
        : String(av).localeCompare(String(bv));
      return ascending ? cmp : -cmp;
    });
  }, [rows, search, onlyShortlisted, sortKey, ascending]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setAscending((v) => !v);
    else {
      setSortKey(key);
      setAscending(true);
    }
  };

  const head = (label: string, key?: SortKey) => (
    <th
      key={label}
      className="px-3 py-2 text-left font-mono text-[10px] uppercase tracking-[0.12em] text-[#A5B4FC] whitespace-nowrap border-b border-white/[0.14]"
    >
      {key ? (
        <button
          type="button"
          onClick={() => toggleSort(key)}
          className="inline-flex items-center gap-1 hover:text-white no-print"
        >
          {label}
          <ArrowUpDown className="w-3 h-3" />
        </button>
      ) : (
        label
      )}
    </th>
  );

  return (
    <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-9 max-w-[1600px] w-full flex flex-col gap-5">
      <section className="flex flex-wrap items-end justify-between gap-4 no-print">
        <div className="flex flex-col gap-1">
          <h1 className="text-[26px] lg:text-[32px] leading-[32px] lg:leading-[38px] tracking-[-0.025em] font-semibold text-on-surface">
            All Teams — Master Sheet
          </h1>
          <p className="text-[13.5px] text-text-secondary">
            Every registered team with round progression, scores and final standing.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="apple-btn-primary inline-flex items-center gap-1.5 min-h-10 px-4 rounded-[11px] text-[13px] font-semibold"
        >
          <Printer className="w-4 h-4" />
          Print / Save PDF
        </button>
      </section>

      <section className="flex flex-wrap items-center gap-3 no-print">
        <label className="flex items-center gap-2 min-h-10 px-3 rounded-[10px] bg-white/[0.06] border border-white/[0.10] flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-text-secondary" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search team, college, problem or member…"
            className="flex-1 bg-transparent text-[13px] text-on-surface outline-none placeholder:text-text-secondary"
          />
        </label>
        <label className="flex items-center gap-2 text-[12.5px] text-text-secondary cursor-pointer">
          <input
            type="checkbox"
            checked={onlyShortlisted}
            onChange={(e) => setOnlyShortlisted(e.target.checked)}
            className="accent-[#6366F1]"
          />
          Shortlisted only
        </label>
        <span className="font-mono text-[11px] text-text-secondary tabular-nums">
          {visibleRows.length} of {teams.length} teams
        </span>
      </section>

      <section className="apple-card print-card all-teams-print-table rounded-[16px] overflow-hidden">
        <div className="hidden print:block px-5 py-4 border-b border-white/[0.10]">
          <h2 className="text-[20px] font-semibold text-on-surface">
            DATAVERSE — AGENTOPS · All Teams Master Sheet
          </h2>
          <p className="text-[12px] text-text-secondary mt-1">
            {visibleRows.length} teams · Generated {new Date().toLocaleString()}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[12.5px]">
            <thead>
              <tr>
                    {head('#')}
                {head('Team', 'teamId')}
                {head('Registration')}
                {head('College', 'collegeName')}
                {head('Members')}
                {head('Chit', 'problemCode')}
                {head('Partition')}
                {head('R1 Status')}
                {head('R1 Score', 'r1')}
                {head('R1 Judge Scores')}
                {head('R1 Outcome')}
                {head('R2 Status')}
                {head('R2 Score', 'r2')}
                {head('R2 Judge Scores')}
                {head('Final', 'final')}
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row, idx) => (
                <tr
                  key={row.team.id}
                  className={`border-b border-white/[0.06] transition-colors hover:bg-white/[0.04] ${
                    row.rank && row.rank <= 3 ? 'bg-[#818CF8]/[0.07]' : ''
                  }`}
                >
                  <td className="px-3 py-2.5 font-mono text-text-secondary tabular-nums">
                    {row.rank ? (
                      <span className="inline-flex items-center gap-1 text-[#A5B4FC]">
                        {row.rank <= 3 && <Trophy className="w-3 h-3 no-print" />}
                        {row.rank}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => navigate('agentxec', row.team.id)}
                      className="text-left hover:text-[#64D2FF] no-print"
                    >
                      <span className="block font-mono text-[11px] text-[#A5B4FC]">
                        {row.team.id}
                      </span>
                      <span className="block font-medium text-on-surface">
                        {row.team.name}
                      </span>
                    </button>
                    <span className="print:hidden font-mono text-[11px] text-[#A5B4FC]">
                      {row.team.id}
                    </span>
                    <span className="hidden print:block font-medium">
                      {row.team.id} — {row.team.name}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-text-secondary">{row.team.registrationStatus}</td>
                  <td className="px-3 py-2.5 text-text-secondary">
                    {row.team.collegeName || '—'}
                  </td>
                  <td className="px-3 py-2.5 text-text-secondary">
                    {row.team.members.join(', ') || '—'}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[#64D2FF]">
                    {row.team.problemCode || '—'}
                  </td>
                  <td className="px-3 py-2.5 text-text-secondary">{row.partition}</td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`font-medium ${
                        row.r1.statusLabel === 'Evaluated'
                          ? 'text-success'
                          : row.r1.statusLabel === 'Pending'
                          ? 'text-text-secondary'
                          : 'text-warning'
                      }`}
                    >
                      {row.r1.statusLabel}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums">
                    {row.r1.officialScore === null ? '—' : formatScore(row.r1.officialScore)}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-text-secondary whitespace-nowrap">
                    {row.r1JudgeScores}
                  </td>
                  <td className="px-3 py-2.5">
                    {eventState.round1Status !== 'completed' ? (
                      <span className="text-text-secondary">Undecided</span>
                    ) : row.team.shortlisted ? (
                      <span className="text-success font-medium">Advanced</span>
                    ) : row.team.registrationStatus === 'Withdrawn' ? (
                      <span className="text-text-secondary">Withdrawn</span>
                    ) : (
                      <span className="text-danger">Eliminated</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`font-medium ${
                        eventState.round2Status === 'not_started'
                          ? 'text-text-secondary'
                          : row.r2.statusLabel === 'Evaluated'
                          ? 'text-success'
                          : row.r2.statusLabel === 'Pending'
                          ? 'text-text-secondary'
                          : 'text-warning'
                      }`}
                    >
                      {eventState.round2Status === 'not_started'
                        ? row.team.shortlisted
                          ? 'Awaiting R2'
                          : 'Not advanced'
                        : row.r2.statusLabel}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums">
                    {row.r2.officialScore === null ? '—' : formatScore(row.r2.officialScore)}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-text-secondary whitespace-nowrap">
                    {row.r2JudgeScores}
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums font-semibold text-on-surface">
                    {row.final === null ? '—' : formatScore(row.final)}
                  </td>
                </tr>
              ))}
              {visibleRows.length === 0 && (
                <tr>
                  <td colSpan={15} className="px-3 py-10 text-center text-text-secondary">
                    No teams match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
