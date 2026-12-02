import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useEvaluation } from '../context/EvaluationContext';
import { RegistrationStatus, Team } from '../types/evaluation';
import {
  compareTeamIds,
  formatScore,
  getTeamRound1Summary,
} from '../utils/scoring';
import { AppleModal } from '../components/AppleModal';

export function TeamsView() {
  const {
    activeWorkspaceRole,
    matchedJudge,
    teams,
    eventState,
    activeJudges,
    partitions,
    evaluations,
    problemStatements,
    navigate,
    registerTeam,
    updateTeamDetails,
    deleteTeam,
    assignProblemToTeam,
    showToast,
  } = useEvaluation();

  const isAdmin = activeWorkspaceRole === 'admin';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [partitionFilter, setPartitionFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'id' | 'desc' | 'asc'>('id');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Register / Edit Team Modal
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<Team | null>(null);
  const [teamNameInput, setTeamNameInput] = useState('');
  const [collegeNameInput, setCollegeNameInput] = useState('');
  const [membersInput, setMembersInput] = useState<string[]>(['', '']);
  const [regStatusInput, setRegStatusInput] =
    useState<RegistrationStatus>('Registered');
  const [problemCodeInput, setProblemCodeInput] = useState('');
  const [savingTeam, setSavingTeam] = useState(false);

  // Delete confirmation
  const [teamToDelete, setTeamToDelete] = useState<Team | null>(null);
  const [deletingTeam, setDeletingTeam] = useState(false);

  // Chit Assignment Modal
  const [chitTeam, setChitTeam] = useState<Team | null>(null);
  const [selectedProblemCode, setSelectedProblemCode] = useState('');
  const [chitReason, setChitReason] = useState('Physical chit draw allocation');
  const [confirmReassign, setConfirmReassign] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [savingChit, setSavingChit] = useState(false);

  const partitionMap = useMemo(() => {
    const map = new Map<string, { name: string; judgeShort: string }>();
    for (const p of partitions) {
      const judge = activeJudges.find((j) => j.id === p.judgeId);
      map.set(p.id, {
        name: p.name,
        judgeShort: judge?.shortName ?? 'Unassigned',
      });
    }
    return map;
  }, [partitions, activeJudges]);

  const teamViewRows = useMemo(() => {
    return teams.map((team) => {
      if (!isAdmin && matchedJudge) {
        const ownEval = evaluations.find(
          (e) =>
            e.round === 'round1' &&
            e.teamId === team.id &&
            e.judgeId === matchedJudge.id
        );
        const statusLabel =
          ownEval?.status === 'Submitted'
            ? 'Evaluated'
            : ownEval?.status === 'Draft'
            ? 'Draft'
            : 'Pending';
        return {
          team,
          displayScore: ownEval ? ownEval.total : null,
          statusLabel,
          judgeBadges: ownEval
            ? [
                {
                  judgeId: matchedJudge.id,
                  shortName: matchedJudge.shortName,
                  score: ownEval.total,
                  status: ownEval.status,
                },
              ]
            : [],
        };
      }

      const summary = getTeamRound1Summary(
        team,
        eventState,
        activeJudges,
        partitions,
        evaluations
      );
      const judgeBadges = summary.expectedJudgeIds.map((jid) => {
        const j = activeJudges.find((item) => item.id === jid);
        const rec = summary.judgeRecords.find((r) => r.judgeId === jid);
        return {
          judgeId: jid,
          shortName: j?.shortName ?? jid.toUpperCase(),
          score: rec ? rec.total : null,
          status: rec ? rec.status : ('Pending' as const),
        };
      });

      return {
        team,
        displayScore: summary.officialScore,
        statusLabel: summary.statusLabel,
        judgeBadges,
      };
    });
  }, [teams, isAdmin, matchedJudge, evaluations, eventState, activeJudges, partitions]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = teamViewRows.filter(({ team, statusLabel }) => {
      const matchesQuery =
        !q ||
        team.id.toLowerCase().includes(q) ||
        team.name.toLowerCase().includes(q) ||
        (team.collegeName ?? '').toLowerCase().includes(q) ||
        team.problemCode.toLowerCase().includes(q) ||
        team.members.some((m) => m.toLowerCase().includes(q));
      const matchesStatus =
        statusFilter === 'all' ||
        statusLabel === statusFilter ||
        team.registrationStatus === statusFilter;
      const matchesPartition =
        partitionFilter === 'all' || team.partitionId === partitionFilter;
      return matchesQuery && matchesStatus && matchesPartition;
    });

    return [...list].sort((a, b) => {
      const scoreA = a.displayScore ?? -1;
      const scoreB = b.displayScore ?? -1;
      if (sortBy === 'desc') return scoreB - scoreA;
      if (sortBy === 'asc') return scoreA - scoreB;
      return compareTeamIds(a.team.id, b.team.id);
    });
  }, [teamViewRows, search, statusFilter, partitionFilter, sortBy]);

  const openRegisterModal = () => {
    setEditingTeam(null);
    setTeamNameInput('');
    setCollegeNameInput('');
    setMembersInput(['', '']);
    setRegStatusInput('Registered');
    setProblemCodeInput('');
    setTeamModalOpen(true);
  };

  const openEditModal = (team: Team) => {
    setEditingTeam(team);
    setTeamNameInput(team.name);
    setCollegeNameInput(team.collegeName ?? '');
    setMembersInput(team.members.length > 0 ? [...team.members] : ['']);
    setRegStatusInput(team.registrationStatus);
    setProblemCodeInput(team.problemCode || '');
    setTeamModalOpen(true);
  };

  const openChitModal = (team: Team) => {
    setChitTeam(team);
    setSelectedProblemCode(team.problemCode);
    setChitReason('Physical chit draw allocation');
    setConfirmReassign(false);
    setAssignError(null);
  };

  const handleSaveTeam = async () => {
    const cleanMembers = membersInput.map((m) => m.trim()).filter(Boolean);
    if (!teamNameInput.trim()) {
      showToast('Team name is required.', 'warning');
      return;
    }
    if (!collegeNameInput.trim()) {
      showToast('College name is required.', 'warning');
      return;
    }
    if (cleanMembers.length === 0 || cleanMembers.length > 3) {
      showToast('Enter between 1 and 3 student names.', 'warning');
      return;
    }
    setSavingTeam(true);
    try {
      if (editingTeam) {
        await updateTeamDetails(editingTeam.id, {
          name: teamNameInput,
          collegeName: collegeNameInput,
          members: cleanMembers,
          registrationStatus: regStatusInput,
          problemCode: problemCodeInput,
        });
      } else {
        await registerTeam({
          name: teamNameInput,
          collegeName: collegeNameInput,
          members: cleanMembers,
          registrationStatus: regStatusInput,
          problemCode: problemCodeInput,
        });
      }
      setTeamModalOpen(false);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not save team.',
        'warning'
      );
    } finally {
      setSavingTeam(false);
    }
  };

  const handleDeleteTeam = async () => {
    if (!teamToDelete) return;
    setDeletingTeam(true);
    try {
      await deleteTeam(teamToDelete.id);
      setTeamToDelete(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not delete team.',
        'warning'
      );
    } finally {
      setDeletingTeam(false);
    }
  };

  const selectedProblemObj = problemStatements.find(
    (p) => p.code === selectedProblemCode
  );
  const needsReassignConfirm = Boolean(
    chitTeam &&
      ((chitTeam.problemCode && chitTeam.problemCode !== selectedProblemCode) ||
        (selectedProblemObj &&
          selectedProblemObj.assignedTeamId &&
          selectedProblemObj.assignedTeamId !== chitTeam.id))
  );

  const handleAssignChit = async () => {
    if (!chitTeam) return;
    setAssignError(null);
    if (needsReassignConfirm && !confirmReassign) {
      setAssignError(
        'Confirm intentional reassignment before replacing an existing chit allocation.'
      );
      return;
    }
    setSavingChit(true);
    try {
      await assignProblemToTeam({
        teamId: chitTeam.id,
        problemCode: selectedProblemCode,
        reason: chitReason,
        confirmReassign,
      });
      setChitTeam(null);
    } catch (err) {
      setAssignError(
        err instanceof Error ? err.message : 'Unable to assign problem code.'
      );
    } finally {
      setSavingChit(false);
    }
  };

  return (
    <>
      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-9 max-w-6xl w-full flex flex-col gap-5 lg:gap-6">
        {/* Page Title */}
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-[26px] lg:text-[32px] leading-[32px] lg:leading-[38px] tracking-[-0.025em] font-semibold text-on-surface">
              {isAdmin ? 'Teams & Chit Allocation' : 'Assigned Teams'}
            </h1>
            <p className="text-[14px] lg:text-[15px] text-text-secondary">
              {isAdmin
                ? 'Register teams (AG-01+), edit 1–3 students, assign drawn problem codes (AP-01+), and inspect Round 1 scores.'
                : 'Select a team assigned to you to score or update your Round 1 evaluation.'}
            </p>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={openRegisterModal}
              className="apple-btn-primary inline-flex items-center gap-1.5 min-h-10 px-4 rounded-[11px] text-[13.5px] font-semibold whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Register Team</span>
            </button>
          )}
        </section>

        {/* Filter & View Toolbar */}
        <section
          aria-label="Team filters"
          className="apple-card rounded-[16px] p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
        >
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 flex-1">
            <div className="relative flex items-center w-full sm:flex-1 sm:min-w-[210px] sm:max-w-xs">
              <Search
                className="w-4 h-4 text-[#98989D] absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, team, college, student, or code..."
                aria-label="Search teams"
                className="w-full min-h-10 pl-9 pr-3 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[13.5px] placeholder:text-[#98989D] focus:bg-white/[0.1] focus:border-[#0A84FF] focus:outline-none transition-all"
              />
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
              <div className="relative">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filter by status"
                  className="appearance-none w-full min-h-10 pl-3 pr-8 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[12.5px] font-medium focus:border-[#0A84FF] focus:outline-none cursor-pointer"
                >
                  <option value="all" className="bg-[#1C1C1E]">All Statuses</option>
                  <option value="Evaluated" className="bg-[#1C1C1E]">Evaluated</option>
                  <option value="Partial" className="bg-[#1C1C1E]">Partial</option>
                  <option value="Draft" className="bg-[#1C1C1E]">Draft</option>
                  <option value="Pending" className="bg-[#1C1C1E]">Pending</option>
                  {isAdmin && (
                    <>
                      <option value="Registered" className="bg-[#1C1C1E]">Registered</option>
                      <option value="Checked In" className="bg-[#1C1C1E]">Checked In</option>
                      <option value="Withdrawn" className="bg-[#1C1C1E]">Withdrawn</option>
                    </>
                  )}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#98989D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {isAdmin && eventState.partitionMode === 'enabled' && (
                <div className="relative">
                  <select
                    value={partitionFilter}
                    onChange={(e) => setPartitionFilter(e.target.value)}
                    aria-label="Filter by partition"
                    className="appearance-none w-full min-h-10 pl-3 pr-8 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[12.5px] font-medium focus:border-[#0A84FF] focus:outline-none cursor-pointer"
                  >
                    <option value="all" className="bg-[#1C1C1E]">All Partitions</option>
                    {partitions.slice(0, eventState.partitionCount).map((p) => (
                      <option key={p.id} value={p.id} className="bg-[#1C1C1E]">
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-[#98989D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              )}

              <div className="relative col-span-2 sm:col-span-1">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'id' | 'desc' | 'asc')}
                  aria-label="Sort teams"
                  className="appearance-none w-full min-h-10 pl-3 pr-8 rounded-[10px] bg-white/[0.07] text-on-surface border border-white/[0.08] text-[12.5px] font-medium focus:border-[#0A84FF] focus:outline-none cursor-pointer"
                >
                  <option value="id" className="bg-[#1C1C1E]">Sort: Team ID</option>
                  <option value="desc" className="bg-[#1C1C1E]">Score: High to Low</option>
                  <option value="asc" className="bg-[#1C1C1E]">Score: Low to High</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#98989D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          <div
            className="hidden sm:inline-flex items-center self-start lg:self-auto bg-white/[0.07] rounded-[9px] p-[2.5px] border border-white/[0.06] shrink-0"
            role="group"
            aria-label="View mode"
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] text-[12px] font-medium transition-all ${
                viewMode === 'grid'
                  ? 'bg-[#3A3A3C] text-white shadow'
                  : 'text-text-secondary hover:text-on-surface'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] text-[12px] font-medium transition-all ${
                viewMode === 'list'
                  ? 'bg-[#3A3A3C] text-white shadow'
                  : 'text-text-secondary hover:text-on-surface'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>List</span>
            </button>
          </div>
        </section>

        {/* Teams Grid / List */}
        {filteredRows.length === 0 ? (
          <section className="apple-card rounded-[20px] p-10 flex flex-col items-center justify-center text-center gap-3">
            <p className="text-[17px] font-semibold text-on-surface">
              {teams.length === 0 ? 'No Teams Available' : 'No Matching Teams'}
            </p>
            <p className="text-[14px] text-text-secondary max-w-md">
              {teams.length === 0
                ? isAdmin
                  ? 'Register your first team using the Register Team button above.'
                  : 'No teams are currently assigned to your judge profile.'
                : 'Try adjusting your search query or filters.'}
            </p>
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
            {filteredRows.map(({ team, displayScore, statusLabel, judgeBadges }) => {
              const pInfo = partitionMap.get(team.partitionId);
              const isEvaluated = statusLabel === 'Evaluated';
              const isDraft = statusLabel === 'Draft';
              const isPartial = statusLabel === 'Partial';

              const statusColor = isEvaluated
                ? 'text-success'
                : isPartial
                ? 'text-[#64D2FF]'
                : isDraft
                ? 'text-[#0A84FF]'
                : 'text-warning';

              if (viewMode === 'list') {
                return (
                  <div
                    key={team.id}
                    className="apple-card rounded-[14px] px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-[#2C2C2E]/85 transition-all"
                  >
                    <button
                      type="button"
                      onClick={() => navigate('evaluate-r1', team.id)}
                      className="flex items-center gap-4 min-w-[240px] text-left flex-1"
                    >
                      <span className="font-mono text-[13px] font-medium text-[#0A84FF] w-14">
                        {team.id}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[15.5px] font-medium text-on-surface tracking-[-0.01em] truncate">
                          {team.name}
                        </p>
                        {team.collegeName && (
                          <p className="text-[12px] text-[#8E8E93] truncate">
                            {team.collegeName}
                          </p>
                        )}
                        <p className="text-[13px] text-text-secondary truncate">
                          {team.members.join(', ')}
                        </p>
                      </div>
                    </button>
                    <div className="flex flex-wrap items-center gap-4">
                      <span className="font-mono text-[12px] text-text-secondary bg-white/[0.06] px-2 py-0.5 rounded-[6px] border border-white/[0.08]">
                        {team.problemCode || 'No Chit'}
                      </span>
                      {isAdmin && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openChitModal(team)}
                            className="p-1.5 rounded-[8px] text-text-secondary hover:text-[#64D2FF] hover:bg-white/[0.08]"
                            title="Assign problem chit"
                          >
                            <Tag className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(team)}
                            className="p-1.5 rounded-[8px] text-text-secondary hover:text-on-surface hover:bg-white/[0.08]"
                            title="Edit team"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setTeamToDelete(team)}
                            className="p-1.5 rounded-[8px] text-text-secondary hover:text-danger hover:bg-danger/10"
                            title="Delete team"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                      <span
                        className={`text-[12.5px] font-semibold w-24 text-right ${statusColor}`}
                      >
                        {statusLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => navigate('evaluate-r1', team.id)}
                        className="text-[18px] font-semibold text-on-surface tabular-nums w-24 text-right"
                      >
                        {displayScore === null ? '—' : formatScore(displayScore)}{' '}
                        <span className="text-[13px] text-text-secondary font-normal">
                          / 50
                        </span>
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <article
                  key={team.id}
                  className="apple-card rounded-[18px] p-5 flex flex-col justify-between gap-4 hover:bg-[#2C2C2E]/80 hover:border-white/[0.16] transition-all h-full"
                >
                  <div className="flex flex-col gap-2 w-full">
                    <header className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => navigate('evaluate-r1', team.id)}
                        className="text-left"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[12.5px] font-medium text-[#0A84FF]">
                            {team.id}
                          </span>
                          {team.registrationStatus !== 'Registered' && (
                            <span className="text-[11px] font-medium text-text-secondary">
                              · {team.registrationStatus}
                            </span>
                          )}
                        </div>
                        <h2 className="text-[17px] leading-[22px] tracking-[-0.015em] font-semibold text-on-surface mt-0.5 hover:text-[#64D2FF] transition-colors">
                          {team.name}
                        </h2>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-mono text-[11.5px] font-medium text-text-secondary bg-white/[0.06] px-2 py-0.5 rounded-[6px] border border-white/[0.08]">
                          {team.problemCode || 'No Chit'}
                        </span>
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => openChitModal(team)}
                              className="p-1.5 rounded-[8px] text-text-secondary hover:text-[#64D2FF] hover:bg-white/[0.08]"
                              aria-label={`Assign problem chit for ${team.id}`}
                              title="Assign problem chit"
                            >
                              <Tag className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(team)}
                              className="p-1.5 rounded-[8px] text-text-secondary hover:text-on-surface hover:bg-white/[0.08]"
                              aria-label={`Edit ${team.id}`}
                              title="Edit team"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setTeamToDelete(team)}
                              className="p-1.5 rounded-[8px] text-text-secondary hover:text-danger hover:bg-danger/10"
                              aria-label={`Delete ${team.id}`}
                              title="Delete team"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </header>

                    {team.collegeName && (
                      <p className="text-[12.5px] font-medium text-[#98989D] truncate">
                        {team.collegeName}
                      </p>
                    )}

                    <p className="text-[13.5px] text-text-secondary leading-snug">
                      {team.members.join(', ')}
                    </p>

                    {isAdmin && judgeBadges.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {judgeBadges.map((jb) => (
                          <span
                            key={jb.judgeId}
                            className="text-[11px] font-medium px-2 py-0.5 rounded-[6px] bg-white/[0.05] border border-white/[0.07] text-text-secondary tabular-nums"
                          >
                            {jb.shortName}:{' '}
                            <span className="text-on-surface">
                              {jb.score === null ? 'Pending' : `${formatScore(jb.score)}`}
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate('evaluate-r1', team.id)}
                    className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2 w-full text-left"
                  >
                    <div className="flex flex-col">
                      <span className="text-[11px] font-medium text-text-secondary">
                        {eventState.partitionMode === 'enabled'
                          ? `${pInfo?.name ?? 'Partition 1'} · ${pInfo?.judgeShort ?? 'Unassigned'}`
                          : 'Unified Evaluation'}
                      </span>
                      <span
                        className={`text-[12.5px] font-semibold mt-0.5 ${statusColor}`}
                      >
                        {statusLabel}
                      </span>
                    </div>
                    <span
                      className={`text-[20px] font-semibold tabular-nums tracking-[-0.015em] ${
                        displayScore === null ? 'text-text-secondary' : 'text-on-surface'
                      }`}
                    >
                      {displayScore === null ? '—' : formatScore(displayScore)}{' '}
                      <span className="text-[13.5px] text-text-secondary font-normal">
                        / 50
                      </span>
                    </span>
                  </button>
                </article>
              );
            })}
          </section>
        )}
      </main>

      {/* Register / Edit Team Modal */}
      <AppleModal
        open={teamModalOpen}
        onClose={() => setTeamModalOpen(false)}
        maxWidthClass="max-w-lg"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[19px] font-semibold text-on-surface">
            {editingTeam ? `Edit ${editingTeam.id}` : 'Register New Team'}
          </h2>
          <button
            type="button"
            onClick={() => setTeamModalOpen(false)}
            aria-label="Close modal"
            className="p-2 rounded-[8px] text-text-secondary hover:text-on-surface hover:bg-white/[0.08]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-text-secondary">
            Team Name
          </span>
          <input
            type="text"
            maxLength={100}
            value={teamNameInput}
            onChange={(e) => setTeamNameInput(e.target.value)}
            placeholder="e.g., Neural Architects"
            className="min-h-11 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-text-secondary">
            College Name
          </span>
          <input
            type="text"
            maxLength={160}
            value={collegeNameInput}
            onChange={(e) => setCollegeNameInput(e.target.value)}
            placeholder="e.g., Loyola College, Chennai"
            className="min-h-11 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
          />
        </label>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-text-secondary">
              Student Members (1 to 3)
            </span>
            {membersInput.length < 3 && (
              <button
                type="button"
                onClick={() => setMembersInput((prev) => [...prev, ''])}
                className="text-[12px] font-medium text-[#0A84FF] hover:opacity-80 min-h-8 px-1"
              >
                + Add Student
              </button>
            )}
          </div>
          {membersInput.map((member, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={member}
                onChange={(e) => {
                  const val = e.target.value;
                  setMembersInput((prev) =>
                    prev.map((m, i) => (i === idx ? val : m))
                  );
                }}
                placeholder={`Student ${idx + 1} full name`}
                className="flex-1 min-h-11 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
              />
              {membersInput.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setMembersInput((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="min-w-10 min-h-10 flex items-center justify-center rounded-[9px] text-text-secondary hover:text-danger hover:bg-white/[0.06]"
                  aria-label={`Remove student ${idx + 1}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-text-secondary">
            Registration Status
          </span>
          <select
            value={regStatusInput}
            onChange={(e) =>
              setRegStatusInput(e.target.value as RegistrationStatus)
            }
            className="min-h-11 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
          >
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
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-text-secondary">
            Problem Code (Chit)
          </span>
          <select
            value={problemCodeInput}
            onChange={(e) => setProblemCodeInput(e.target.value)}
            className="min-h-11 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
          >
            <option value="" className="bg-[#1C1C1E]">
              — Unassigned —
            </option>
            {problemStatements.map((prob) => (
              <option key={prob.code} value={prob.code} className="bg-[#1C1C1E]">
                {prob.code} · {prob.title}
                {prob.assignedTeamId && prob.assignedTeamId !== editingTeam?.id
                  ? ` (Assigned to ${prob.assignedTeamId})`
                  : ''}
              </option>
            ))}
          </select>
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setTeamModalOpen(false)}
            className="apple-btn-secondary min-h-10 px-4 rounded-[11px] text-[14px] font-medium"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={savingTeam}
            onClick={handleSaveTeam}
            className="apple-btn-primary min-h-10 px-5 rounded-[11px] text-[14px] font-semibold disabled:opacity-50"
          >
            {savingTeam
              ? 'Saving...'
              : editingTeam
              ? 'Save Changes'
              : 'Register Team'}
          </button>
        </div>
      </AppleModal>

      {/* Chit Problem Assignment Modal */}
      <AppleModal
        open={Boolean(chitTeam)}
        onClose={() => setChitTeam(null)}
        maxWidthClass="max-w-lg"
      >
        {chitTeam && (
          <>
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[19px] font-semibold text-on-surface">
                  Assign Drawn Problem Chit
                </h2>
                <p className="text-[13px] text-text-secondary">
                  {chitTeam.id} — {chitTeam.name} (Current:{' '}
                  {chitTeam.problemCode || 'Unassigned'})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setChitTeam(null)}
                aria-label="Close modal"
                className="p-2 rounded-[8px] text-text-secondary hover:text-on-surface hover:bg-white/[0.08]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-text-secondary">
                Select Problem Statement Code
              </span>
              <select
                value={selectedProblemCode}
                onChange={(e) => {
                  setSelectedProblemCode(e.target.value);
                  setConfirmReassign(false);
                  setAssignError(null);
                }}
                className="min-h-11 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
              >
                <option value="" className="bg-[#1C1C1E]">
                  — Unassigned —
                </option>
                {problemStatements.map((prob) => (
                  <option key={prob.code} value={prob.code} className="bg-[#1C1C1E]">
                    {prob.code} · {prob.title}
                    {prob.assignedTeamId && prob.assignedTeamId !== chitTeam.id
                      ? ` (Assigned to ${prob.assignedTeamId})`
                      : ''}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-text-secondary">
                Allocation Note / Reason
              </span>
              <input
                type="text"
                value={chitReason}
                onChange={(e) => setChitReason(e.target.value)}
                className="min-h-11 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[13.5px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
              />
            </label>

            {needsReassignConfirm && (
              <div className="rounded-[12px] bg-warning/10 border border-warning/30 p-3 flex flex-col gap-2">
                <div className="flex items-start gap-2 text-warning text-[12.5px] font-medium">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Duplicate / Reassignment Safeguard: This action replaces an existing problem allocation.
                  </span>
                </div>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmReassign}
                    onChange={(e) => setConfirmReassign(e.target.checked)}
                    className="mt-0.5 accent-[#FF9F0A]"
                  />
                  <span className="text-[12.5px] text-on-surface">
                    Confirm intentional reassignment and preserve history.
                  </span>
                </label>
              </div>
            )}

            {assignError && (
              <p className="text-[12.5px] text-danger">{assignError}</p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setChitTeam(null)}
                className="apple-btn-secondary min-h-10 px-4 rounded-[11px] text-[14px] font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingChit}
                onClick={handleAssignChit}
                className="apple-btn-primary min-h-10 px-5 rounded-[11px] text-[14px] font-semibold disabled:opacity-50"
              >
                {savingChit ? 'Assigning...' : 'Save Chit Assignment'}
              </button>
            </div>
          </>
        )}
      </AppleModal>

      {/* Delete Team Confirmation */}
      <AppleModal
        open={Boolean(teamToDelete)}
        onClose={() => setTeamToDelete(null)}
        maxWidthClass="max-w-md"
      >
        {teamToDelete && (
          <>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[19px] font-semibold text-on-surface">
                Delete Team?
              </h2>
              <button
                type="button"
                onClick={() => setTeamToDelete(null)}
                aria-label="Close modal"
                className="p-2 rounded-[8px] text-text-secondary hover:text-on-surface hover:bg-white/[0.08]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-[12px] bg-danger/10 border border-danger/30 p-3 flex items-start gap-2 text-danger text-[12.5px]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                This permanently deletes{' '}
                <strong>
                  {teamToDelete.id} — {teamToDelete.name}
                </strong>
                , its public card and any evaluation records for this team. This
                cannot be undone.
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTeamToDelete(null)}
                className="apple-btn-secondary min-h-10 px-4 rounded-[11px] text-[14px] font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingTeam}
                onClick={handleDeleteTeam}
                className="min-h-10 px-5 rounded-[11px] text-[14px] font-semibold bg-danger text-white hover:opacity-90 disabled:opacity-50"
              >
                {deletingTeam ? 'Deleting...' : 'Delete Team'}
              </button>
            </div>
          </>
        )}
      </AppleModal>
    </>
  );
}
