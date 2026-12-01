import { useMemo, useState } from 'react';
import { ChevronDown, LayoutGrid, List, Search } from 'lucide-react';
import { useEvaluation } from '../context/EvaluationContext';
import { formatScore, sumRound1 } from '../utils/scoring';

export function TeamsView() {
  const { state, navigate } = useEvaluation();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [partitionFilter, setPartitionFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'id' | 'desc' | 'asc'>('id');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const partitionMap = useMemo(() => {
    const map = new Map<string, { name: string; judgeShort: string }>();
    for (const p of state.partitions) {
      const judge = state.judges.find((j) => j.id === p.judgeId);
      map.set(p.id, {
        name: p.name,
        judgeShort: judge?.shortName ?? 'Unassigned',
      });
    }
    return map;
  }, [state.partitions, state.judges]);

  const filteredTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = state.teams.filter((team) => {
      const matchesQuery =
        !q ||
        team.id.toLowerCase().includes(q) ||
        team.name.toLowerCase().includes(q) ||
        team.problemCode.toLowerCase().includes(q) ||
        team.members.some((m) => m.toLowerCase().includes(q));
      const matchesStatus =
        statusFilter === 'all' || team.round1Status === statusFilter;
      const matchesPartition =
        partitionFilter === 'all' || team.partitionId === partitionFilter;
      return matchesQuery && matchesStatus && matchesPartition;
    });

    return [...list].sort((a, b) => {
      const scoreA = a.round1Status === 'Pending' ? -1 : sumRound1(a.round1Scores);
      const scoreB = b.round1Status === 'Pending' ? -1 : sumRound1(b.round1Scores);
      if (sortBy === 'desc') return scoreB - scoreA;
      if (sortBy === 'asc') return scoreA - scoreB;
      return a.id.localeCompare(b.id);
    });
  }, [state.teams, search, statusFilter, partitionFilter, sortBy]);

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setPartitionFilter('all');
    setSortBy('id');
  };

  return (
    <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-9 max-w-6xl w-full flex flex-col gap-5 lg:gap-6">
      {/* Page Title */}
      <section className="flex flex-col gap-1">
        <h1 className="text-[26px] lg:text-[32px] leading-[32px] lg:leading-[38px] tracking-[-0.025em] font-semibold text-on-surface">
          Teams
        </h1>
        <p className="text-[14px] lg:text-[15px] text-text-secondary">
          Manage and evaluate participating teams. Select a team to review or update Round 1 scoring.
        </p>
      </section>

      {/* Apple Spotlight-Style Filter & View Toolbar */}
      <section
        aria-label="Team filters"
        className="apple-card rounded-[16px] p-3.5 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex items-center flex-1 min-w-[200px] sm:max-w-xs">
            <Search
              className="w-4 h-4 text-[#8E8E93] absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, team, or code..."
              aria-label="Search teams"
              className="w-full min-h-9 pl-9 pr-3 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[13.5px] placeholder:text-[#8E8E93] focus:bg-white/[0.1] focus:border-[#0A84FF] focus:ring-2 focus:ring-[#0A84FF]/30 focus:outline-none transition-all"
            />
          </div>

          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by evaluation status"
              className="appearance-none min-h-9 pl-3 pr-8 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[12.5px] font-medium focus:border-[#0A84FF] focus:ring-2 focus:ring-[#0A84FF]/30 focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-[#1C1C1E]">All Statuses</option>
              <option value="Evaluated" className="bg-[#1C1C1E]">Evaluated</option>
              <option value="Draft" className="bg-[#1C1C1E]">Draft</option>
              <option value="Pending" className="bg-[#1C1C1E]">Pending</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#8E8E93] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <div className="relative">
            <select
              value={partitionFilter}
              onChange={(e) => setPartitionFilter(e.target.value)}
              aria-label="Filter by partition"
              className="appearance-none min-h-9 pl-3 pr-8 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[12.5px] font-medium focus:border-[#0A84FF] focus:ring-2 focus:ring-[#0A84FF]/30 focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-[#1C1C1E]">All Partitions</option>
              {state.partitions.map((p) => (
                <option key={p.id} value={p.id} className="bg-[#1C1C1E]">
                  {p.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#8E8E93] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <div className="relative">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'id' | 'desc' | 'asc')}
              aria-label="Sort by score"
              className="appearance-none min-h-9 pl-3 pr-8 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[12.5px] font-medium focus:border-[#0A84FF] focus:ring-2 focus:ring-[#0A84FF]/30 focus:outline-none cursor-pointer"
            >
              <option value="id" className="bg-[#1C1C1E]">Sort: Team ID</option>
              <option value="desc" className="bg-[#1C1C1E]">Score: High to Low</option>
              <option value="asc" className="bg-[#1C1C1E]">Score: Low to High</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#8E8E93] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* Apple Segmented Control */}
        <div
          className="hidden sm:inline-flex items-center bg-white/[0.07] rounded-[9px] p-[2.5px] border border-white/[0.06]"
          role="group"
          aria-label="View mode"
        >
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] text-[12px] font-medium transition-all duration-150 ${
              viewMode === 'grid'
                ? 'bg-[#3A3A3C] text-white shadow-[0_1px_2px_rgba(0,0,0,0.45),inset_0_0.5px_0_rgba(255,255,255,0.16)]'
                : 'text-text-secondary hover:text-on-surface'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Grid</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] text-[12px] font-medium transition-all duration-150 ${
              viewMode === 'list'
                ? 'bg-[#3A3A3C] text-white shadow-[0_1px_2px_rgba(0,0,0,0.45),inset_0_0.5px_0_rgba(255,255,255,0.16)]'
                : 'text-text-secondary hover:text-on-surface'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>List</span>
          </button>
        </div>
      </section>

      {/* Team Grid or List */}
      {filteredTeams.length === 0 ? (
        <section className="apple-card rounded-[20px] p-10 flex flex-col items-center justify-center text-center gap-3">
          <p className="text-[17px] font-semibold text-on-surface">
            No Matching Teams
          </p>
          <p className="text-[14px] text-text-secondary max-w-md">
            Try adjusting your search query, status filter, or partition selection.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-2 min-h-9 px-4 rounded-[10px] apple-btn-secondary text-[13px] font-medium"
          >
            Clear Filters
          </button>
        </section>
      ) : (
        <section
          aria-label="Participating teams"
          className={
            viewMode === 'grid'
              ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 lg:gap-4 items-stretch'
              : 'grid grid-cols-1 gap-2'
          }
        >
          {filteredTeams.map((team) => {
            const pInfo = partitionMap.get(team.partitionId);
            const total = sumRound1(team.round1Scores);
            const isEvaluated = team.round1Status === 'Evaluated';
            const isDraft = team.round1Status === 'Draft';

            const statusColor = isEvaluated
              ? 'text-success'
              : isDraft
              ? 'text-[#0A84FF]'
              : 'text-warning';
            const dotColor = isEvaluated
              ? 'bg-success'
              : isDraft
              ? 'bg-[#0A84FF]'
              : 'bg-warning';

            if (viewMode === 'list') {
              return (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => navigate('evaluate-r1', team.id)}
                  className="text-left apple-card rounded-[14px] px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-[#2C2C2E]/85 hover:border-white/[0.16] active:scale-[0.995] transition-all duration-150"
                >
                  <div className="flex items-center gap-4 min-w-[240px]">
                    <span className="font-mono text-[13px] font-medium text-[#0A84FF] w-14">
                      {team.id}
                    </span>
                    <div>
                      <p className="text-[15.5px] font-medium text-on-surface tracking-[-0.01em]">
                        {team.name}
                      </p>
                      <p className="text-[13px] text-text-secondary">
                        {team.members.join(', ')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-6">
                    <span className="font-mono text-[12px] text-text-secondary bg-white/[0.06] px-2 py-0.5 rounded-[6px] border border-white/[0.08]">
                      {team.problemCode}
                    </span>
                    <span className="text-[12px] text-text-secondary hidden md:inline">
                      {pInfo?.name} · {pInfo?.judgeShort}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 text-[12.5px] font-medium w-24 ${statusColor}`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${dotColor}`}
                        aria-hidden="true"
                      />
                      {team.round1Status}
                    </span>
                    <span className="text-[18px] font-semibold text-on-surface tabular-nums w-20 text-right">
                      {team.round1Status === 'Pending'
                        ? '—'
                        : formatScore(total)}{' '}
                      <span className="text-[13px] text-text-secondary font-normal">
                        / 50
                      </span>
                    </span>
                  </div>
                </button>
              );
            }

            return (
              <button
                key={team.id}
                type="button"
                onClick={() => navigate('evaluate-r1', team.id)}
                className="text-left apple-card rounded-[18px] p-5 flex flex-col justify-between gap-4 hover:bg-[#2C2C2E]/80 hover:border-white/[0.16] active:scale-[0.988] transition-all duration-150 h-full"
              >
                <div className="flex flex-col gap-2 w-full">
                  <header className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[12.5px] font-medium text-[#0A84FF]">
                        {team.id}
                      </span>
                      <h2 className="text-[17px] leading-[22px] tracking-[-0.015em] font-semibold text-on-surface mt-0.5">
                        {team.name}
                      </h2>
                    </div>
                    <span className="font-mono text-[11.5px] font-medium text-text-secondary bg-white/[0.06] px-2 py-0.5 rounded-[6px] border border-white/[0.08]">
                      {team.problemCode}
                    </span>
                  </header>
                  <p className="text-[13.5px] text-text-secondary leading-snug">
                    {team.members.join(', ')}
                  </p>
                </div>

                <footer className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2 w-full">
                  <div className="flex flex-col">
                    <span className="text-[11px] font-medium text-text-secondary">
                      {pInfo?.name} · {pInfo?.judgeShort}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 text-[12.5px] font-medium mt-0.5 ${statusColor}`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${dotColor}`}
                        aria-hidden="true"
                      />
                      {team.round1Status}
                    </span>
                  </div>
                  <span
                    className={`text-[20px] font-semibold tabular-nums tracking-[-0.015em] ${
                      team.round1Status === 'Pending'
                        ? 'text-text-secondary'
                        : 'text-on-surface'
                    }`}
                  >
                    {team.round1Status === 'Pending' ? '—' : formatScore(total)}{' '}
                    <span className="text-[13.5px] text-text-secondary font-normal">
                      / 50
                    </span>
                  </span>
                </footer>
              </button>
            );
          })}
        </section>
      )}
    </main>
  );
}
