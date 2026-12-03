import { isTeamEligible } from '../utils/teamEligibility';
import { useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, FileSpreadsheet, FileText, RotateCcw, Search } from 'lucide-react';
import { AppleModal } from '../components/AppleModal';
import { useEvaluation } from '../context/EvaluationContext';
import {
  compareTeamIds,
  formatScore,
  getTeamRound1Summary,
} from '../utils/scoring';
import {
  buildRound1MasterReport,
  buildShortlistedTeamsReport,
} from '../utils/reportExports';

type ShortlistStatusFilter = 'all' | 'selected' | 'not_selected' | 'pending';
type BatchFilter = 'all' | 'online' | 'on_spot';
type ScoreBracketFilter =
  | 'all'
  | 'evaluated'
  | '40_plus'
  | '30_to_39'
  | '20_to_29'
  | 'below_20'
  | 'pending';
type ShortlistSortBy =
  | 'score_desc'
  | 'score_asc'
  | 'college'
  | 'department'
  | 'team_id';

export function ShortlistingView() {
  const {
    teams,
    problemStatements,
    judges,
    activeJudges,
    evaluations,
    eventState,
    navigate,
    toggleShortlist,
    confirmShortlist,
  } = useEvaluation();

  const [filter, setFilter] = useState<ShortlistStatusFilter>('all');
  const [search, setSearch] = useState('');
  const [batchFilter, setBatchFilter] = useState<BatchFilter>('all');
  const [panelFilter, setPanelFilter] = useState<string>('all');
  const [collegeFilter, setCollegeFilter] = useState<string>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [scoreFilter, setScoreFilter] = useState<ScoreBracketFilter>('all');
  const [minThreshold, setMinThreshold] = useState<string>('');
  const [sortBy, setSortBy] = useState<ShortlistSortBy>('score_desc');
  const [confirming, setConfirming] = useState(false);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);

  const activeTeams = useMemo(
    () =>
      teams
        .filter(isTeamEligible)
        .sort((a, b) => compareTeamIds(a.id, b.id)),
    [teams]
  );

  // Distinct colleges, departments & panels/problem statements
  const collegeOptions = useMemo(() => {
    const map = new Map<string, { value: string; label: string; count: number }>();
    for (const t of activeTeams) {
      const label = (t.collegeName ?? '').trim();
      if (!label) continue;
      const key = label.toLowerCase();
      const existing = map.get(key);
      if (existing) existing.count += 1;
      else map.set(key, { value: key, label, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) =>
      a.label.localeCompare(b.label)
    );
  }, [activeTeams]);

  const departmentOptions = useMemo(() => {
    const map = new Map<string, { value: string; label: string; count: number }>();
    for (const t of activeTeams) {
      const label = (t.departmentName ?? '').trim();
      if (!label) continue;
      const key = label.toLowerCase();
      const existing = map.get(key);
      if (existing) existing.count += 1;
      else map.set(key, { value: key, label, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) =>
      a.label.localeCompare(b.label)
    );
  }, [activeTeams]);

  const panelOptions = useMemo(() => {
    const codes = new Set<string>();
    for (const p of problemStatements) {
      if (p.code) codes.add(p.code);
    }
    for (const t of activeTeams) {
      if (t.problemCode) codes.add(t.problemCode);
    }
    return Array.from(codes).sort(compareTeamIds);
  }, [problemStatements, activeTeams]);

  const rankedRows = useMemo(() => {
    return activeTeams.map((team) => ({
      team,
      summary: getTeamRound1Summary(team, activeJudges, evaluations),
    }));
  }, [activeTeams, activeJudges, evaluations]);

  const shortlistedCount = activeTeams.filter((t) => t.shortlisted).length;
  const notSelectedCount = activeTeams.length - shortlistedCount;
  const pendingEvalCount = rankedRows.filter((r) => !r.summary.isComplete).length;

  const hasActiveFilters =
    filter !== 'all' ||
    search.trim() !== '' ||
    batchFilter !== 'all' ||
    panelFilter !== 'all' ||
    collegeFilter !== 'all' ||
    departmentFilter !== 'all' ||
    scoreFilter !== 'all' ||
    minThreshold.trim() !== '' ||
    sortBy !== 'score_desc';

  const resetAllFilters = () => {
    setFilter('all');
    setSearch('');
    setBatchFilter('all');
    setPanelFilter('all');
    setCollegeFilter('all');
    setDepartmentFilter('all');
    setScoreFilter('all');
    setMinThreshold('');
    setSortBy('score_desc');
  };

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const parsedThreshold = minThreshold.trim() === '' ? null : Number(minThreshold);
    const hasNumericThreshold =
      parsedThreshold !== null && !Number.isNaN(parsedThreshold);

    const filtered = rankedRows.filter(({ team, summary }) => {
      const collegeLower = (team.collegeName ?? '').trim().toLowerCase();
      const deptLower = (team.departmentName ?? '').trim().toLowerCase();
      const appType = team.applicationType === 'on_spot' ? 'on_spot' : 'online';

      const matchesSearch =
        !q ||
        team.id.toLowerCase().includes(q) ||
        team.name.toLowerCase().includes(q) ||
        collegeLower.includes(q) ||
        deptLower.includes(q) ||
        team.problemCode.toLowerCase().includes(q);
      if (!matchesSearch) return false;

      if (batchFilter !== 'all' && appType !== batchFilter) {
        return false;
      }
      if (panelFilter !== 'all') {
        if (panelFilter === 'unassigned') {
          if (team.problemCode) return false;
        } else if (team.problemCode !== panelFilter) {
          return false;
        }
      }
      if (collegeFilter !== 'all' && collegeLower !== collegeFilter) {
        return false;
      }
      if (departmentFilter !== 'all' && deptLower !== departmentFilter) {
        return false;
      }

      const score = summary.officialScore;
      if (hasNumericThreshold && (score === null || score < parsedThreshold)) {
        return false;
      }

      if (scoreFilter === 'evaluated' && score === null) return false;
      if (scoreFilter === 'pending' && score !== null) return false;
      if (scoreFilter === '40_plus' && (score === null || score < 40)) return false;
      if (scoreFilter === '30_to_39' && (score === null || score < 30 || score >= 40))
        return false;
      if (scoreFilter === '20_to_29' && (score === null || score < 20 || score >= 30))
        return false;
      if (scoreFilter === 'below_20' && (score === null || score >= 20))
        return false;

      if (filter === 'selected') return team.shortlisted;
      if (filter === 'not_selected') return !team.shortlisted;
      if (filter === 'pending') return !summary.isComplete;
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'score_asc') {
        const sA = a.summary.officialScore ?? Number.POSITIVE_INFINITY;
        const sB = b.summary.officialScore ?? Number.POSITIVE_INFINITY;
        if (sA !== sB) return sA - sB;
        return compareTeamIds(a.team.id, b.team.id);
      }
      if (sortBy === 'college') {
        const cA = (a.team.collegeName ?? '').trim();
        const cB = (b.team.collegeName ?? '').trim();
        const cmp = cA.localeCompare(cB);
        if (cmp !== 0) return cmp;
        const sA = a.summary.officialScore ?? -1;
        const sB = b.summary.officialScore ?? -1;
        if (sB !== sA) return sB - sA;
        return compareTeamIds(a.team.id, b.team.id);
      }
      if (sortBy === 'department') {
        const dA = (a.team.departmentName ?? '').trim();
        const dB = (b.team.departmentName ?? '').trim();
        const cmp = dA.localeCompare(dB);
        if (cmp !== 0) return cmp;
        const sA = a.summary.officialScore ?? -1;
        const sB = b.summary.officialScore ?? -1;
        if (sB !== sA) return sB - sA;
        return compareTeamIds(a.team.id, b.team.id);
      }
      if (sortBy === 'team_id') {
        return compareTeamIds(a.team.id, b.team.id);
      }
      const sA = a.summary.officialScore ?? -1;
      const sB = b.summary.officialScore ?? -1;
      if (sB !== sA) return sB - sA;
      return compareTeamIds(a.team.id, b.team.id);
    });
  }, [
    rankedRows,
    filter,
    search,
    batchFilter,
    panelFilter,
    collegeFilter,
    departmentFilter,
    scoreFilter,
    minThreshold,
    sortBy,
  ]);

  return (
    <>
    <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-9 max-w-6xl w-full flex flex-col gap-5 lg:gap-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[26px] lg:text-[32px] leading-[32px] lg:leading-[38px] tracking-[-0.025em] font-semibold text-on-surface">
            Round 1 Shortlisting Review
          </h1>
          <p className="text-[14px] lg:text-[15px] text-text-secondary">
            Filter by batch/panel, score threshold, college, department, and qualification status before confirming Round 2 finalists.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              setConfirming(true);
              try {
                await confirmShortlist();
                setDownloadModalOpen(true);
              } finally {
                setConfirming(false);
              }
            }}
            disabled={confirming || shortlistedCount === 0}
            className="apple-btn-primary min-h-10 px-4 rounded-[11px] text-[14px] font-semibold disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            {confirming
              ? 'Confirming...'
              : `Confirm Shortlisting (${shortlistedCount})`}
          </button>
          <button
            type="button"
            disabled={shortlistedCount === 0}
            onClick={() =>
              buildShortlistedTeamsReport({
                teams,
                activeJudges,
                allJudges: judges,
                evaluations,
                eventState,
              }).downloadExcel()
            }
            className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-3 rounded-[10px] text-[12.5px] font-medium whitespace-nowrap shrink-0 disabled:opacity-45"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-success" />
            <span>Download Data (Excel)</span>
          </button>
          <button
            type="button"
            disabled={shortlistedCount === 0}
            onClick={() =>
              buildShortlistedTeamsReport({
                teams,
                activeJudges,
                allJudges: judges,
                evaluations,
                eventState,
              }).downloadPdf()
            }
            className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-3 rounded-[10px] text-[12.5px] font-medium whitespace-nowrap shrink-0 disabled:opacity-45"
          >
            <FileText className="w-3.5 h-3.5 text-[#64D2FF]" />
            <span>Download Data (PDF)</span>
          </button>
          <button
            type="button"
            disabled={activeTeams.length === 0}
            onClick={() =>
              buildRound1MasterReport({
                teams,
                activeJudges,
                allJudges: judges,
                evaluations,
                eventState,
              }).downloadExcel()
            }
            className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-3 rounded-[10px] text-[12.5px] font-medium whitespace-nowrap shrink-0 disabled:opacity-45"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-success" />
            <span>R1 Excel</span>
          </button>
          <button
            type="button"
            disabled={activeTeams.length === 0}
            onClick={() =>
              buildRound1MasterReport({
                teams,
                activeJudges,
                allJudges: judges,
                evaluations,
                eventState,
              }).downloadPdf()
            }
            className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-3 rounded-[10px] text-[12.5px] font-medium whitespace-nowrap shrink-0 disabled:opacity-45"
          >
            <FileText className="w-3.5 h-3.5 text-[#64D2FF]" />
            <span>R1 PDF</span>
          </button>
        </div>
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

      {/* Universal Filter Bar (Batch/Panel, Score Threshold, College, Department, Status & Sort) */}
      <section
        aria-label="Universal shortlisting filters"
        className="apple-card rounded-[16px] p-4 flex flex-col gap-3"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex items-center w-full lg:max-w-sm">
            <Search
              className="w-4 h-4 text-[#98989D] absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, team, college, dept, or code..."
              aria-label="Filter shortlisted candidates"
              className="w-full min-h-10 pl-9 pr-3 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[13.5px] placeholder:text-[#98989D] focus:border-[#0A84FF] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex items-center overflow-x-auto no-scrollbar bg-white/[0.07] border border-white/[0.06] rounded-[9px] p-[2.5px]"
              role="group"
              aria-label="Filter candidates by qualification status"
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

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1.5 min-h-9 px-3 rounded-[9px] bg-white/[0.06] border border-white/[0.08] text-[12px] font-medium text-text-secondary hover:text-on-surface whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-2.5 pt-2 border-t border-white/[0.07]">
          {/* Batch Filter (Online vs On-Spot) */}
          <div className="relative">
            <select
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value as BatchFilter)}
              aria-label="Filter by registration batch"
              className="appearance-none w-full min-h-10 pl-3 pr-8 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[12.5px] font-medium focus:border-[#0A84FF] focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-[#1C1C1E]">
                All Batches
              </option>
              <option value="online" className="bg-[#1C1C1E]">
                Online Batch
              </option>
              <option value="on_spot" className="bg-[#1C1C1E]">
                On-Spot Batch
              </option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#98989D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Problem Panel / Chit Filter */}
          <div className="relative">
            <select
              value={panelFilter}
              onChange={(e) => setPanelFilter(e.target.value)}
              aria-label="Filter by problem panel"
              className="appearance-none w-full min-h-10 pl-3 pr-8 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[12.5px] font-medium focus:border-[#0A84FF] focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-[#1C1C1E]">
                All Problem Panels ({panelOptions.length})
              </option>
              <option value="unassigned" className="bg-[#1C1C1E]">
                No Chit Assigned
              </option>
              {panelOptions.map((code) => (
                <option key={code} value={code} className="bg-[#1C1C1E]">
                  Panel {code}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#98989D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* College-Wise Filter */}
          <div className="relative">
            <select
              value={collegeFilter}
              onChange={(e) => setCollegeFilter(e.target.value)}
              aria-label="Universal college filter"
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

          {/* Department-Wise Filter */}
          <div className="relative">
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              aria-label="Universal department filter"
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

          {/* Score Tier + Numeric Min Threshold */}
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1 min-w-0">
              <select
                value={scoreFilter}
                onChange={(e) =>
                  setScoreFilter(e.target.value as ScoreBracketFilter)
                }
                aria-label="Score tier filter"
                className="appearance-none w-full min-h-10 pl-2.5 pr-7 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[12px] font-medium focus:border-[#0A84FF] focus:outline-none cursor-pointer"
              >
                <option value="all" className="bg-[#1C1C1E]">
                  All Scores
                </option>
                <option value="evaluated" className="bg-[#1C1C1E]">
                  Evaluated
                </option>
                <option value="40_plus" className="bg-[#1C1C1E]">
                  40.0 – 50.0
                </option>
                <option value="30_to_39" className="bg-[#1C1C1E]">
                  30.0 – 39.5
                </option>
                <option value="20_to_29" className="bg-[#1C1C1E]">
                  20.0 – 29.5
                </option>
                <option value="below_20" className="bg-[#1C1C1E]">
                  Below 20
                </option>
                <option value="pending" className="bg-[#1C1C1E]">
                  Pending
                </option>
              </select>
              <ChevronDown className="w-3 h-3 text-[#98989D] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
            <input
              type="number"
              min={0}
              max={50}
              step={0.5}
              value={minThreshold}
              onChange={(e) => setMinThreshold(e.target.value)}
              placeholder="Min ≥"
              aria-label="Minimum Round 1 score threshold"
              title="Minimum Round 1 Score Threshold (/50)"
              className="no-spinner w-[68px] shrink-0 min-h-10 px-2 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[12px] font-mono tabular-nums placeholder:text-[#98989D] focus:border-[#0A84FF] focus:outline-none"
            />
          </div>

          {/* Sort Selector */}
          <div className="relative">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ShortlistSortBy)}
              aria-label="Sort shortlisting teams"
              className="appearance-none w-full min-h-10 pl-3 pr-8 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[12.5px] font-medium focus:border-[#0A84FF] focus:outline-none cursor-pointer"
            >
              <option value="score_desc" className="bg-[#1C1C1E]">
                Sort: Score High → Low
              </option>
              <option value="score_asc" className="bg-[#1C1C1E]">
                Sort: Score Low → High
              </option>
              <option value="college" className="bg-[#1C1C1E]">
                Sort: College (A → Z)
              </option>
              <option value="department" className="bg-[#1C1C1E]">
                Sort: Department (A → Z)
              </option>
              <option value="team_id" className="bg-[#1C1C1E]">
                Sort: Team ID (AG-01+)
              </option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#98989D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <p className="text-[12px] text-text-secondary tabular-nums">
          Showing <span className="text-on-surface font-semibold">{filteredRows.length}</span> of{' '}
          <span className="text-on-surface font-semibold">{activeTeams.length}</span> eligible teams · Confirming shortlisting automatically downloads Detailed Shortlisted Teams Reports (Excel &amp; PDF)
        </p>
      </section>

      {/* Mobile Inset Grouped Review Cards */}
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
                  {(team.collegeName || team.departmentName) && (
                    <p className="text-[12px] text-[#98989D] truncate mt-0.5">
                      {team.collegeName || '—'}
                      {team.departmentName ? ` · ${team.departmentName}` : ''}
                    </p>
                  )}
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
                  const rec = summary.judgeRecords.find((r) => r.judgeId === judge.id);
                  return (
                    <div
                      key={judge.id}
                      className="py-2 flex items-center justify-between text-[13px]"
                    >
                      <span className="text-text-secondary">{judge.shortName}</span>
                      {!rec ? (
                        <span className="font-mono text-[#98989D]">NIL</span>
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
                  College &amp; Dept
                </th>
                <th className="py-3 px-4 text-[12px] font-medium text-text-secondary">
                  Batch · Panel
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
                    colSpan={7 + activeJudges.length}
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
                    <td className="py-3.5 px-4 max-w-[220px]">
                      <p className="text-[13px] text-on-surface truncate">
                        {team.collegeName || '—'}
                      </p>
                      <p className="text-[11.5px] text-text-secondary truncate">
                        {team.departmentName || '—'}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-[12px] text-text-secondary whitespace-nowrap">
                      <span className="text-on-surface">
                        {team.applicationType === 'on_spot' ? 'On-Spot' : 'Online'}
                      </span>{' '}
                      ·{' '}
                      <span className="font-mono text-[#64D2FF]">
                        {team.problemCode || '—'}
                      </span>
                    </td>

                    {activeJudges.map((judge) => {
                      const rec = summary.judgeRecords.find(
                        (r) => r.judgeId === judge.id
                      );
                      if (!rec) {
                        return (
                          <td
                            key={judge.id}
                            className="py-3.5 px-4 font-mono text-[12px] text-[#98989D]"
                          >
                            NIL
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
                      {summary.officialScore === null ? (
                        <span className="text-[13px] font-medium text-warning">Pending</span>
                      ) : (
                        <div className="flex flex-col items-end">
                          <span>{formatScore(summary.officialScore)}</span>
                          <span className="text-[10.5px] font-normal text-text-secondary">
                            avg of {summary.submittedRecords.length}
                          </span>
                        </div>
                      )}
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

    {/* Post-Confirm Shortlisting Download Data Modal */}
    <AppleModal
      open={downloadModalOpen}
      onClose={() => setDownloadModalOpen(false)}
      maxWidthClass="max-w-md"
    >
      <div className="flex items-center gap-2.5 text-success">
        <CheckCircle2 className="w-5 h-5 shrink-0" />
        <h2 className="text-[19px] font-semibold text-on-surface">
          Shortlist Confirmed — Download Data
        </h2>
      </div>
      <p className="text-[13.5px] text-text-secondary leading-relaxed">
        {shortlistedCount} advancing team(s) are confirmed for Round 2 (AGENTXEC). Click below to download the Shortlisted Teams Report (Excel or PDF).
      </p>
      <div className="flex flex-wrap gap-2.5 pt-1">
        <button
          type="button"
          disabled={shortlistedCount === 0}
          onClick={() =>
            buildShortlistedTeamsReport({
              teams,
              activeJudges,
              allJudges: judges,
              evaluations,
              eventState: { ...eventState, shortlistConfirmed: true },
            }).downloadExcel()
          }
          className="apple-btn-primary inline-flex items-center justify-center gap-2 min-h-10 px-4 rounded-[11px] text-[13.5px] font-semibold flex-1 whitespace-nowrap disabled:opacity-45"
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>Download Data (Excel)</span>
        </button>
        <button
          type="button"
          disabled={shortlistedCount === 0}
          onClick={() =>
            buildShortlistedTeamsReport({
              teams,
              activeJudges,
              allJudges: judges,
              evaluations,
              eventState: { ...eventState, shortlistConfirmed: true },
            }).downloadPdf()
          }
          className="apple-btn-secondary inline-flex items-center justify-center gap-2 min-h-10 px-4 rounded-[11px] text-[13.5px] font-semibold flex-1 whitespace-nowrap disabled:opacity-45"
        >
          <FileText className="w-4 h-4 text-[#64D2FF]" />
          <span>Download Data (PDF)</span>
        </button>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={() => setDownloadModalOpen(false)}
          className="apple-btn-secondary min-h-9 px-4 rounded-[10px] text-[13px] font-medium"
        >
          Stay Here
        </button>
        <button
          type="button"
          onClick={() => {
            setDownloadModalOpen(false);
            navigate('agentxec');
          }}
          className="apple-btn-primary min-h-9 px-4 rounded-[10px] text-[13px] font-semibold"
        >
          Continue to Round 2
        </button>
      </div>
    </AppleModal>
    </>
  );
}
