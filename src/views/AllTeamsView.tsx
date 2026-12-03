import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  Printer,
  RotateCcw,
  Search,
  Trophy,
} from 'lucide-react';
import { useEvaluation } from '../context/EvaluationContext';
import { TeamOverviewModal } from '../components/TeamContactsView';
import { Team } from '../types/evaluation';
import {
  compareTeamIds,
  formatOrdinalRank,
  formatScore,
  getJudgeDisplayShortName,
  getTeamFinalSummary,
  sortFinalistsWithManualOrder,
} from '../utils/scoring';
import {
  buildAllTeamsReportWorkbooks,
  getRound1QualificationLabel,
} from '../utils/reportExports';
import { getTeamMemberContacts } from '../utils/teamContacts';

type SortKey =
  | 'rank'
  | 'teamId'
  | 'name'
  | 'departmentName'
  | 'collegeName'
  | 'problemCode'
  | 'r1'
  | 'r1Status'
  | 'r2'
  | 'final';

type RoundProgressionFilter = 'all' | 'round1_only' | 'round2_advanced';
type QualificationFilter = 'all' | 'selected' | 'eliminated' | 'pending';

export function AllTeamsView() {
  const {
    teams,
    problemStatements,
    evaluations,
    eventState,
    judges,
    activeJudges,
    navigate,
  } = useEvaluation();

  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [collegeFilter, setCollegeFilter] = useState<string>('all');
  const [progressionFilter, setProgressionFilter] =
    useState<RoundProgressionFilter>('all');
  const [qualificationFilter, setQualificationFilter] =
    useState<QualificationFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('teamId');
  const [ascending, setAscending] = useState(true);
  const [overviewTeam, setOverviewTeam] = useState<Team | null>(null);

  const collegeOptions = useMemo(() => {
    const map = new Map<string, { value: string; label: string; count: number }>();
    for (const t of teams) {
      const label = (t.collegeName ?? '').trim();
      if (!label) continue;
      const key = label.toLowerCase();
      const existing = map.get(key);
      if (existing) existing.count += 1;
      else map.set(key, { value: key, label, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [teams]);

  const departmentOptions = useMemo(() => {
    const map = new Map<string, { value: string; label: string; count: number }>();
    for (const t of teams) {
      const label = (t.departmentName ?? '').trim();
      if (!label) continue;
      const key = label.toLowerCase();
      const existing = map.get(key);
      if (existing) existing.count += 1;
      else map.set(key, { value: key, label, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [teams]);

  const rankByTeamId = useMemo(() => {
    const rankedFinalists = sortFinalistsWithManualOrder(
      teams,
      eventState,
      activeJudges,
      evaluations
    );
    const map = new Map<string, number>();
    for (const r of rankedFinalists) {
      map.set(r.team.id, r.rank);
    }
    return map;
  }, [teams, eventState, activeJudges, evaluations]);

  const rows = useMemo(() => {
    return teams.map((team) => {
      const summary = getTeamFinalSummary(
        team,
        eventState,
        activeJudges,
        evaluations
      );
      const r1Status = getRound1QualificationLabel(team, eventState);
      const r1JudgeTokens = activeJudges.map((j) => {
        const rec = summary.r1.submittedRecords.find((r) => r.judgeId === j.id);
        return {
          judgeId: j.id,
          label: getJudgeDisplayShortName(j.id, judges, j.shortName),
          value: rec ? formatScore(rec.total) : 'NIL',
        };
      });
      const r2JudgeTokens = activeJudges.map((j) => {
        const rec = summary.r2.submittedRecords.find((r) => r.judgeId === j.id);
        return {
          judgeId: j.id,
          label: getJudgeDisplayShortName(j.id, judges, j.shortName),
          value: rec ? formatScore(rec.total) : 'NIL',
        };
      });

      return {
        team,
        r1: summary.r1,
        r2: summary.r2,
        r1Status,
        finalScore: summary.combinedScore,
        displaySortScore: summary.displaySortScore,
        finalRank: rankByTeamId.get(team.id) ?? null,
        r1JudgeTokens,
        r2JudgeTokens,
      };
    });
  }, [teams, eventState, activeJudges, evaluations, judges, rankByTeamId]);

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = rows.filter((r) => {
      const collegeLower = (r.team.collegeName ?? '').trim().toLowerCase();
      const deptLower = (r.team.departmentName ?? '').trim().toLowerCase();

      if (departmentFilter !== 'all' && deptLower !== departmentFilter) {
        return false;
      }
      if (collegeFilter !== 'all' && collegeLower !== collegeFilter) {
        return false;
      }
      if (progressionFilter === 'round1_only' && r.team.shortlisted) {
        return false;
      }
      if (progressionFilter === 'round2_advanced' && !r.team.shortlisted) {
        return false;
      }
      if (qualificationFilter === 'selected' && r.r1Status !== 'Selected') {
        return false;
      }
      if (qualificationFilter === 'eliminated' && r.r1Status !== 'Not Selected') {
        return false;
      }
      if (qualificationFilter === 'pending' && r.r1Status !== 'Pending') {
        return false;
      }

      if (!q) return true;
      return [
        r.team.id,
        r.team.name,
        r.team.collegeName ?? '',
        r.team.departmentName ?? '',
        r.team.problemCode,
        r.team.members.join(' '),
        ...getTeamMemberContacts(r.team).flatMap((c) => [c.email, c.mobile]),
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'rank': {
          const rA = a.finalRank ?? Number.MAX_SAFE_INTEGER;
          const rB = b.finalRank ?? Number.MAX_SAFE_INTEGER;
          cmp = rA - rB;
          if (cmp === 0) cmp = compareTeamIds(a.team.id, b.team.id);
          break;
        }
        case 'name':
          cmp = a.team.name.localeCompare(b.team.name);
          break;
        case 'departmentName':
          cmp = (a.team.departmentName ?? '').localeCompare(
            b.team.departmentName ?? ''
          );
          break;
        case 'collegeName':
          cmp = (a.team.collegeName ?? '').localeCompare(
            b.team.collegeName ?? ''
          );
          break;
        case 'problemCode':
          cmp = (a.team.problemCode || '').localeCompare(
            b.team.problemCode || ''
          );
          break;
        case 'r1':
          cmp = (a.r1.officialScore ?? -1) - (b.r1.officialScore ?? -1);
          break;
        case 'r1Status':
          cmp = a.r1Status.localeCompare(b.r1Status);
          break;
        case 'r2':
          cmp = (a.r2.officialScore ?? -1) - (b.r2.officialScore ?? -1);
          break;
        case 'final':
          cmp = (a.finalScore ?? -1) - (b.finalScore ?? -1);
          break;
        default:
          cmp = compareTeamIds(a.team.id, b.team.id);
      }
      return ascending ? cmp : -cmp;
    });
  }, [
    rows,
    search,
    departmentFilter,
    collegeFilter,
    progressionFilter,
    qualificationFilter,
    sortKey,
    ascending,
  ]);

  const hasActiveFilters =
    search.trim() !== '' ||
    departmentFilter !== 'all' ||
    collegeFilter !== 'all' ||
    progressionFilter !== 'all' ||
    qualificationFilter !== 'all';

  const resetFilters = () => {
    setSearch('');
    setDepartmentFilter('all');
    setCollegeFilter('all');
    setProgressionFilter('all');
    setQualificationFilter('all');
  };

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setAscending((v) => !v);
    else {
      setSortKey(key);
      setAscending(key === 'r1' || key === 'r2' || key === 'final' ? false : true);
    }
  };

  const buildExports = () => {
    const parts: string[] = [];
    if (departmentFilter !== 'all') parts.push(`Dept: ${departmentFilter}`);
    if (collegeFilter !== 'all') parts.push(`College: ${collegeFilter}`);
    if (progressionFilter !== 'all') parts.push(`Round: ${progressionFilter}`);
    if (qualificationFilter !== 'all') parts.push(`Status: ${qualificationFilter}`);

    return buildAllTeamsReportWorkbooks({
      rows: visibleRows.map((r) => ({
        team: r.team,
        r1Score: r.r1.officialScore,
        r1Status: r.r1Status,
        r2Score: r.r2.officialScore,
        finalScore: r.finalScore,
        finalRank: r.finalRank,
      })),
      activeJudges,
      allJudges: judges,
      evaluations,
      eventState,
      filterNote: parts.length > 0 ? parts.join(' | ') : undefined,
    });
  };

  const head = (label: string, key?: SortKey, alignRight = false) => (
    <th
      key={label}
      className={`px-3 py-2.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#A5B4FC] whitespace-nowrap border-b border-white/[0.14] ${
        alignRight ? 'text-right' : 'text-left'
      }`}
    >
      {key ? (
        <button
          type="button"
          onClick={() => toggleSort(key)}
          className={`inline-flex items-center gap-1 hover:text-white no-print ${
            alignRight ? 'ml-auto' : ''
          }`}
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
            Complete registered roster with student contact details, department, college, assigned chit, dynamic judge scores (NIL if unsubmitted), round progression, and final standing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => buildExports().downloadExcel()}
            className="apple-btn-primary inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-[11px] text-[13px] font-semibold whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={() => buildExports().downloadPdf()}
            className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-[11px] text-[13px] font-medium whitespace-nowrap shrink-0"
          >
            <FileText className="w-4 h-4" />
            <span>Export PDF</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-[11px] text-[13px] font-medium whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" />
            <span>Print</span>
          </button>
        </div>
      </section>

      {/* Interactive Filter Toolbar */}
      <section
        aria-label="All Teams filters"
        className="apple-card rounded-[16px] p-4 flex flex-col gap-3 no-print"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-2 min-h-10 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-[#98989D] shrink-0" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Team ID, Name, Member, Email, Mobile, Department, College, or Problem Code..."
              className="flex-1 bg-transparent text-[13px] text-on-surface outline-none placeholder:text-[#98989D]"
            />
          </label>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 min-h-10 px-3 rounded-[10px] bg-white/[0.06] border border-white/[0.08] text-[12.5px] font-medium text-text-secondary hover:text-on-surface whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {/* Department Filter */}
          <div className="relative">
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              aria-label="Filter by Department"
              className="appearance-none w-full min-h-10 pl-3 pr-8 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[12.5px] font-medium focus:border-[#0A84FF] focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-[#1C1C1E]">
                All Departments ({departmentOptions.length})
              </option>
              {departmentOptions.map((d) => (
                <option key={d.value} value={d.value} className="bg-[#1C1C1E]">
                  {d.label} ({d.count})
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#98989D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* College Filter */}
          <div className="relative">
            <select
              value={collegeFilter}
              onChange={(e) => setCollegeFilter(e.target.value)}
              aria-label="Filter by College"
              className="appearance-none w-full min-h-10 pl-3 pr-8 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[12.5px] font-medium focus:border-[#0A84FF] focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-[#1C1C1E]">
                All Colleges ({collegeOptions.length})
              </option>
              {collegeOptions.map((c) => (
                <option key={c.value} value={c.value} className="bg-[#1C1C1E]">
                  {c.label} ({c.count})
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#98989D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Round Progression Filter */}
          <div className="relative">
            <select
              value={progressionFilter}
              onChange={(e) =>
                setProgressionFilter(e.target.value as RoundProgressionFilter)
              }
              aria-label="Filter by Round Progression"
              className="appearance-none w-full min-h-10 pl-3 pr-8 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[12.5px] font-medium focus:border-[#0A84FF] focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-[#1C1C1E]">
                All Round Progression
              </option>
              <option value="round1_only" className="bg-[#1C1C1E]">
                Round 1 Only (Not Advanced)
              </option>
              <option value="round2_advanced" className="bg-[#1C1C1E]">
                Advanced to Round 2
              </option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#98989D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Qualification Status Filter */}
          <div className="relative">
            <select
              value={qualificationFilter}
              onChange={(e) =>
                setQualificationFilter(e.target.value as QualificationFilter)
              }
              aria-label="Filter by Qualification Status"
              className="appearance-none w-full min-h-10 pl-3 pr-8 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[12.5px] font-medium focus:border-[#0A84FF] focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-[#1C1C1E]">
                All Qualification Statuses
              </option>
              <option value="selected" className="bg-[#1C1C1E]">
                Selected (Round 2)
              </option>
              <option value="eliminated" className="bg-[#1C1C1E]">
                Eliminated / Not Selected
              </option>
              <option value="pending" className="bg-[#1C1C1E]">
                Pending Decision
              </option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#98989D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <p className="text-[12px] text-text-secondary tabular-nums">
          Showing <span className="text-on-surface font-semibold">{visibleRows.length}</span> of{' '}
          <span className="text-on-surface font-semibold">{teams.length}</span> registered teams · Unsubmitted judge scores render as <span className="font-mono text-text-secondary">NIL</span> in exports
        </p>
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
              <tr className="bg-white/[0.03]">
                {head('Team ID', 'teamId')}
                {head('Team Name', 'name')}
                {head('Member Names')}
                {head('Contact Details')}
                {head('Department', 'departmentName')}
                {head('College', 'collegeName')}
                {head('Assigned Problem', 'problemCode')}
                {head('Round 1 Score', 'r1', true)}
                {head('R1 Judge Breakdown')}
                {head('Round 1 Status', 'r1Status')}
                {head('Round 2 Score', 'r2', true)}
                {head('R2 Judge Breakdown')}
                {head('Final Total', 'final', true)}
                {head('Final Rank', 'rank', true)}
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr
                  key={row.team.id}
                  className={`border-b border-white/[0.06] transition-colors hover:bg-white/[0.04] ${
                    row.finalRank && row.finalRank <= 3 ? 'bg-[#818CF8]/[0.07]' : ''
                  }`}
                >
                  <td className="px-3 py-2.5 font-mono text-[12px] font-semibold text-[#0A84FF] whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() =>
                        navigate(row.team.shortlisted ? 'agentxec' : 'evaluate-r1', row.team.id)
                      }
                      className="hover:underline no-print"
                    >
                      {row.team.id}
                    </button>
                    <span className="hidden print:inline">{row.team.id}</span>
                  </td>

                  <td className="px-3 py-2.5 font-medium text-on-surface min-w-[160px]">
                    <button
                      type="button"
                      onClick={() => setOverviewTeam(row.team)}
                      className="text-left hover:text-[#64D2FF] hover:underline no-print"
                      title="Click to view team overview & student contact details"
                    >
                      {row.team.name}
                    </button>
                    <span className="hidden print:inline">{row.team.name}</span>
                  </td>

                  <td className="px-3 py-2.5 text-text-secondary min-w-[190px]">
                    {row.team.members.join(', ') || '—'}
                  </td>

                  <td className="px-3 py-2.5 text-[11.5px] text-text-secondary min-w-[230px]">
                    {(() => {
                      const contacts = getTeamMemberContacts(row.team).filter(
                        (c) => Boolean(c.email.trim() || c.mobile.trim())
                      );
                      if (contacts.length === 0) return '—';
                      return (
                        <div className="flex flex-col gap-1">
                          {contacts.map((c, idx) => (
                            <div key={idx} className="leading-snug">
                              <span className="text-on-surface/90 font-medium">
                                {c.name}:
                              </span>{' '}
                              {c.email && (
                                <>
                                  <a
                                    href={`mailto:${c.email}`}
                                    className="text-[#64D2FF] hover:underline break-all no-print"
                                  >
                                    {c.email}
                                  </a>
                                  <span className="hidden print:inline break-all">
                                    {c.email}
                                  </span>
                                </>
                              )}
                              {c.email && c.mobile && (
                                <span className="text-[#8E8E93]"> · </span>
                              )}
                              {c.mobile && (
                                <>
                                  <a
                                    href={`tel:${c.mobile}`}
                                    className="font-mono text-on-surface/90 hover:text-white whitespace-nowrap no-print"
                                  >
                                    {c.mobile}
                                  </a>
                                  <span className="hidden print:inline font-mono whitespace-nowrap">
                                    {c.mobile}
                                  </span>
                                </>
                              )}
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                  </td>

                  <td className="px-3 py-2.5 text-text-secondary whitespace-nowrap">
                    {row.team.departmentName || '—'}
                  </td>

                  <td className="px-3 py-2.5 text-text-secondary min-w-[170px]">
                    {row.team.collegeName || '—'}
                  </td>

                  <td className="px-3 py-2.5 font-mono text-[#64D2FF] whitespace-nowrap">
                    {row.team.problemCode || '—'}
                  </td>

                  <td className="px-3 py-2.5 font-mono text-right tabular-nums whitespace-nowrap font-semibold text-on-surface">
                    {row.r1.officialScore === null
                      ? 'Pending'
                      : `${formatScore(row.r1.officialScore)} / 50`}
                  </td>

                  <td className="px-3 py-2.5 font-mono text-[11px] whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      {row.r1JudgeTokens.map((tok) => (
                        <span
                          key={tok.judgeId}
                          className={`px-1.5 py-0.5 rounded-[5px] border ${
                            tok.value === 'NIL'
                              ? 'bg-white/[0.03] border-white/[0.07] text-[#98989D]'
                              : 'bg-white/[0.06] border-white/[0.1] text-on-surface'
                          }`}
                        >
                          {tok.label}: {tok.value}
                        </span>
                      ))}
                    </div>
                  </td>

                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-[6px] text-[11.5px] font-semibold ${
                        row.r1Status === 'Selected'
                          ? 'bg-success/15 text-success border border-success/30'
                          : row.r1Status === 'Not Selected'
                          ? 'bg-danger/15 text-danger border border-danger/30'
                          : 'bg-white/[0.07] text-text-secondary border border-white/[0.1]'
                      }`}
                    >
                      {row.r1Status}
                    </span>
                  </td>

                  <td className="px-3 py-2.5 font-mono text-right tabular-nums whitespace-nowrap font-semibold text-[#64D2FF]">
                    {!row.team.shortlisted
                      ? 'NIL'
                      : row.r2.officialScore === null
                      ? 'Pending'
                      : `${formatScore(row.r2.officialScore)} / 50`}
                  </td>

                  <td className="px-3 py-2.5 font-mono text-[11px] whitespace-nowrap">
                    {!row.team.shortlisted ? (
                      <span className="text-[#98989D]">NIL</span>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        {row.r2JudgeTokens.map((tok) => (
                          <span
                            key={tok.judgeId}
                            className={`px-1.5 py-0.5 rounded-[5px] border ${
                              tok.value === 'NIL'
                                ? 'bg-white/[0.03] border-white/[0.07] text-[#98989D]'
                                : 'bg-white/[0.06] border-white/[0.1] text-on-surface'
                            }`}
                          >
                            {tok.label}: {tok.value}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>

                  <td className="px-3 py-2.5 font-mono text-right tabular-nums whitespace-nowrap font-semibold text-on-surface">
                    {row.finalScore === null
                      ? 'Pending'
                      : `${formatScore(row.finalScore)} / 100`}
                  </td>

                  <td className="px-3 py-2.5 font-mono text-right tabular-nums whitespace-nowrap">
                    {row.finalRank ? (
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          row.finalRank <= 3 ? 'text-[#64D2FF]' : 'text-on-surface'
                        }`}
                      >
                        {row.finalRank <= 3 && <Trophy className="w-3.5 h-3.5 no-print" />}
                        {formatOrdinalRank(row.finalRank)}
                      </span>
                    ) : (
                      <span className="text-text-secondary">—</span>
                    )}
                  </td>
                </tr>
              ))}
              {visibleRows.length === 0 && (
                <tr>
                  <td colSpan={14} className="px-3 py-10 text-center text-text-secondary">
                    No teams match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <TeamOverviewModal
        team={overviewTeam}
        problem={problemStatements.find((p) => p.code === overviewTeam?.problemCode)}
        onClose={() => setOverviewTeam(null)}
        onOpenEvaluation={(team) =>
          navigate(team.shortlisted ? 'agentxec' : 'evaluate-r1', team.id)
        }
        evaluationLabel={overviewTeam?.shortlisted ? 'Open Round 2 Review' : 'Open Round 1 Review'}
      />
    </main>
  );
}
