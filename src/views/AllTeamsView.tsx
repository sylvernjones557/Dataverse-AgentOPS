import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  Printer,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useEvaluation } from '../context/EvaluationContext';
import { TeamOverviewModal } from '../components/TeamContactsView';
import { ApplicationType, RegistrationStatus, Team, TeamReviewStatus } from '../types/evaluation';
import { compareTeamIds } from '../utils/scoring';
import { buildAllTeamsReportWorkbooks } from '../utils/reportExports';
import { getTeamMemberContacts } from '../utils/teamContacts';

type SortKey =
  | 'teamId'
  | 'name'
  | 'collegeName'
  | 'departmentName'
  | 'applicationType'
  | 'registrationStatus'
  | 'reviewStatus'
  | 'problemCode';

type ApplicationTypeFilter = 'all' | ApplicationType;
type RegistrationStatusFilter = 'all' | RegistrationStatus;

function reviewStatusLabel(status?: TeamReviewStatus): string {
  if (status === 'pending') return 'Review Needed';
  if (status === 'rejected') return 'Rejected';
  return 'Approved';
}

export function AllTeamsView() {
  const { teams, problemStatements, navigate } = useEvaluation();

  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [collegeFilter, setCollegeFilter] = useState<string>('all');
  const [applicationFilter, setApplicationFilter] =
    useState<ApplicationTypeFilter>('all');
  const [regStatusFilter, setRegStatusFilter] =
    useState<RegistrationStatusFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('teamId');
  const [ascending, setAscending] = useState(true);
  const [overviewTeam, setOverviewTeam] = useState<Team | null>(null);

  const problemTitleByCode = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of problemStatements) {
      map.set(p.code, p.title);
    }
    return map;
  }, [problemStatements]);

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

  const rows = useMemo(() => {
    return teams.map((team) => ({
      team,
      problemTitle: team.problemCode ? problemTitleByCode.get(team.problemCode) : undefined,
      appType: (team.applicationType === 'on_spot' ? 'on_spot' : 'online') as ApplicationType,
      reviewLabel: reviewStatusLabel(team.reviewStatus),
    }));
  }, [teams, problemTitleByCode]);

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
      if (applicationFilter !== 'all' && r.appType !== applicationFilter) {
        return false;
      }
      if (regStatusFilter !== 'all' && r.team.registrationStatus !== regStatusFilter) {
        return false;
      }

      if (!q) return true;
      return [
        r.team.id,
        r.team.name,
        r.team.collegeName ?? '',
        r.team.departmentName ?? '',
        r.team.problemCode,
        r.problemTitle ?? '',
        r.appType === 'on_spot' ? 'on-spot on_spot' : 'online',
        r.team.registrationStatus,
        r.reviewLabel,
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
        case 'name':
          cmp = a.team.name.localeCompare(b.team.name);
          break;
        case 'collegeName':
          cmp = (a.team.collegeName ?? '').localeCompare(
            b.team.collegeName ?? ''
          );
          break;
        case 'departmentName':
          cmp = (a.team.departmentName ?? '').localeCompare(
            b.team.departmentName ?? ''
          );
          break;
        case 'applicationType':
          cmp = a.appType.localeCompare(b.appType);
          break;
        case 'registrationStatus':
          cmp = a.team.registrationStatus.localeCompare(b.team.registrationStatus);
          break;
        case 'reviewStatus':
          cmp = a.reviewLabel.localeCompare(b.reviewLabel);
          break;
        case 'problemCode':
          cmp = (a.team.problemCode || '').localeCompare(
            b.team.problemCode || ''
          );
          break;
        default:
          cmp = compareTeamIds(a.team.id, b.team.id);
      }
      if (cmp === 0 && sortKey !== 'teamId') {
        cmp = compareTeamIds(a.team.id, b.team.id);
      }
      return ascending ? cmp : -cmp;
    });
  }, [
    rows,
    search,
    departmentFilter,
    collegeFilter,
    applicationFilter,
    regStatusFilter,
    sortKey,
    ascending,
  ]);

  const hasActiveFilters =
    search.trim() !== '' ||
    departmentFilter !== 'all' ||
    collegeFilter !== 'all' ||
    applicationFilter !== 'all' ||
    regStatusFilter !== 'all';

  const resetFilters = () => {
    setSearch('');
    setDepartmentFilter('all');
    setCollegeFilter('all');
    setApplicationFilter('all');
    setRegStatusFilter('all');
  };

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setAscending((v) => !v);
    else {
      setSortKey(key);
      setAscending(true);
    }
  };

  const buildExports = () => {
    const parts: string[] = [];
    if (departmentFilter !== 'all') parts.push(`Dept: ${departmentFilter}`);
    if (collegeFilter !== 'all') parts.push(`College: ${collegeFilter}`);
    if (applicationFilter !== 'all') {
      parts.push(`Type: ${applicationFilter === 'on_spot' ? 'On-Spot' : 'Online'}`);
    }
    if (regStatusFilter !== 'all') parts.push(`Reg: ${regStatusFilter}`);

    return buildAllTeamsReportWorkbooks({
      rows: visibleRows.map((r) => ({
        team: r.team,
        problemTitle: r.problemTitle,
      })),
      filterNote: parts.length > 0 ? parts.join(' | ') : undefined,
    });
  };

  const head = (label: string, key?: SortKey) => (
    <th
      key={label}
      className="px-3 py-2.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#A5B4FC] whitespace-nowrap border-b border-white/[0.14] text-left"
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
            All Teams — Directory
          </h1>
          <p className="text-[13.5px] text-text-secondary">
            Complete registered teams list showing every team card detail: members, contact details, college, department, application type, status, and assigned chit.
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
              placeholder="Search Team ID, Name, Member, Email, Mobile, College, Department, or Chit..."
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

          {/* Application Type Filter */}
          <div className="relative">
            <select
              value={applicationFilter}
              onChange={(e) =>
                setApplicationFilter(e.target.value as ApplicationTypeFilter)
              }
              aria-label="Filter by Application Type"
              className="appearance-none w-full min-h-10 pl-3 pr-8 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[12.5px] font-medium focus:border-[#0A84FF] focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-[#1C1C1E]">
                All Application Types
              </option>
              <option value="online" className="bg-[#1C1C1E]">
                Online Apply
              </option>
              <option value="on_spot" className="bg-[#1C1C1E]">
                On-Spot Registration
              </option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#98989D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Registration Status Filter */}
          <div className="relative">
            <select
              value={regStatusFilter}
              onChange={(e) =>
                setRegStatusFilter(e.target.value as RegistrationStatusFilter)
              }
              aria-label="Filter by Registration Status"
              className="appearance-none w-full min-h-10 pl-3 pr-8 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[12.5px] font-medium focus:border-[#0A84FF] focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-[#1C1C1E]">
                All Registration Statuses
              </option>
              <option value="Registered" className="bg-[#1C1C1E]">
                Registered
              </option>
              <option value="Checked In" className="bg-[#1C1C1E]">
                Checked In
              </option>
              <option value="Withdrawn" className="bg-[#1C1C1E]">
                Withdrawn
              </option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#98989D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <p className="text-[12px] text-text-secondary tabular-nums">
          Showing <span className="text-on-surface font-semibold">{visibleRows.length}</span> of{' '}
          <span className="text-on-surface font-semibold">{teams.length}</span> registered teams · Excel, PDF &amp; Print replicate the exact team directory below
        </p>
      </section>

      <section className="apple-card print-card all-teams-print-table rounded-[16px] overflow-hidden">
        <div className="hidden print:block px-5 py-4 border-b border-white/[0.10]">
          <h2 className="text-[20px] font-semibold text-on-surface">
            DATAVERSE — AGENTOPS · All Teams Directory
          </h2>
          <p className="text-[12px] text-text-secondary mt-1">
            {visibleRows.length} teams · Generated {new Date().toLocaleString()}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[12.5px]">
            <thead>
              <tr className="bg-white/[0.03]">
                {head('#')}
                {head('Team ID', 'teamId')}
                {head('Team Name', 'name')}
                {head('Member Names')}
                {head('Contact Details')}
                {head('College', 'collegeName')}
                {head('Department', 'departmentName')}
                {head('Type', 'applicationType')}
                {head('Reg. Status', 'registrationStatus')}
                {head('Review Status', 'reviewStatus')}
                {head('Assigned Chit', 'problemCode')}
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row, rowIdx) => (
                <tr
                  key={row.team.id}
                  className="border-b border-white/[0.06] transition-colors hover:bg-white/[0.04]"
                >
                  <td className="px-3 py-2.5 font-mono text-[12px] text-text-secondary tabular-nums whitespace-nowrap">
                    {rowIdx + 1}
                  </td>

                  <td className="px-3 py-2.5 font-mono text-[12px] font-semibold text-[#0A84FF] whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setOverviewTeam(row.team)}
                      className="hover:underline no-print"
                      title="View full team card & contacts"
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

                  <td className="px-3 py-2.5 text-text-secondary min-w-[180px]">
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

                  <td className="px-3 py-2.5 text-text-secondary min-w-[170px]">
                    {row.team.collegeName || '—'}
                  </td>

                  <td className="px-3 py-2.5 text-text-secondary whitespace-nowrap">
                    {row.team.departmentName || '—'}
                  </td>

                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-[6px] text-[11px] font-medium border ${
                        row.appType === 'on_spot'
                          ? 'bg-[#FF9F0A]/12 text-[#FF9F0A] border-[#FF9F0A]/30'
                          : 'bg-[#0A84FF]/12 text-[#64D2FF] border-[#0A84FF]/30'
                      }`}
                    >
                      {row.appType === 'on_spot' ? 'On-Spot' : 'Online'}
                    </span>
                  </td>

                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-[6px] text-[11px] font-medium border ${
                        row.team.registrationStatus === 'Checked In'
                          ? 'bg-success/12 text-success border-success/30'
                          : row.team.registrationStatus === 'Withdrawn'
                          ? 'bg-danger/12 text-danger border-danger/30'
                          : 'bg-white/[0.06] text-text-secondary border-white/[0.10]'
                      }`}
                    >
                      {row.team.registrationStatus}
                    </span>
                  </td>

                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-[6px] text-[11px] font-semibold border ${
                        row.reviewLabel === 'Approved'
                          ? 'bg-success/12 text-success border-success/30'
                          : row.reviewLabel === 'Review Needed'
                          ? 'bg-warning/12 text-warning border-warning/30'
                          : 'bg-danger/12 text-danger border-danger/30'
                      }`}
                    >
                      {row.reviewLabel}
                    </span>
                  </td>

                  <td className="px-3 py-2.5 min-w-[170px]">
                    {row.team.problemCode ? (
                      <div className="flex flex-col gap-0.5">
                        <span className="font-mono text-[#64D2FF] font-semibold whitespace-nowrap">
                          {row.team.problemCode}
                        </span>
                        {row.problemTitle && (
                          <span className="text-[11px] text-text-secondary line-clamp-2">
                            {row.problemTitle}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-[#98989D]">Unassigned</span>
                    )}
                  </td>
                </tr>
              ))}
              {visibleRows.length === 0 && (
                <tr>
                  <td colSpan={11} className="px-3 py-10 text-center text-text-secondary">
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
