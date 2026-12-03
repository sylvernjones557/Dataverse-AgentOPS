import { isTeamEligible } from '../utils/teamEligibility';
import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ChevronDown, Lock, Minus, Plus, Unlock } from 'lucide-react';
import { AppleModal } from '../components/AppleModal';
import { useEvaluation } from '../context/EvaluationContext';
import { EMPTY_R2_SCORES } from '../data/defaults';
import {
  ROUND_2_CRITERIA,
  Round2Scores,
  Round2ScoringMode,
} from '../types/evaluation';
import {
  clampScore,
  compareTeamIds,
  formatScore,
  getTeamFinalSummary,
  sumRound2,
} from '../utils/scoring';

export function Round2AgentXecView() {
  const {
    activeWorkspaceRole,
    matchedJudge,
    teams,
    eventState,
    activeJudges,
    partitions,
    evaluations,
    selectedAgentXecTeamId,
    setSelectedAgentXecTeamId,
    navigate,
    saveRound2Draft,
    submitRound2Evaluation,
    reopenOwnRound2Evaluation,
    setRound2ScoringMode,
  } = useEvaluation();

  const isAdmin = activeWorkspaceRole === 'admin';

  const shortlistedTeams = useMemo(
    () =>
      teams
        .filter((t) => t.shortlisted && isTeamEligible(t))
        .sort((a, b) => compareTeamIds(a.id, b.id)),
    [teams]
  );

  const selectedTeam =
    shortlistedTeams.find((t) => t.id === selectedAgentXecTeamId) ??
    shortlistedTeams[0];

  const ownR2Eval = useMemo(() => {
    if (!selectedTeam || !matchedJudge) return undefined;
    return evaluations.find(
      (e) =>
        e.round === 'round2' &&
        e.teamId === selectedTeam.id &&
        e.judgeId === matchedJudge.id
    );
  }, [evaluations, selectedTeam, matchedJudge]);

  const [scores, setScores] = useState<Round2Scores>(
    (ownR2Eval?.scores as Round2Scores) ?? { ...EMPTY_R2_SCORES }
  );
  const [remarks, setRemarks] = useState<string>(ownR2Eval?.remarks ?? '');
  const [saving, setSaving] = useState(false);

  // Admin Single-Judge Exception Modal
  const [modeModalOpen, setModeModalOpen] = useState(false);
  const [modeInput, setModeInput] = useState<Round2ScoringMode>(
    eventState.round2ScoringMode
  );
  const [exceptionJudgeId, setExceptionJudgeId] = useState<string>(
    eventState.round2ExceptionJudgeId || activeJudges[0]?.id || 'j1'
  );
  const [modeReason, setModeReason] = useState('');

  useEffect(() => {
    setScores((ownR2Eval?.scores as Round2Scores) ?? { ...EMPTY_R2_SCORES });
    setRemarks(ownR2Eval?.remarks ?? '');
  }, [selectedTeam?.id, ownR2Eval?.id, ownR2Eval?.status, ownR2Eval?.scores, ownR2Eval?.remarks]);

  if (!selectedTeam) {
    return (
      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-8 max-w-4xl w-full flex flex-col gap-4">
        <section className="apple-card rounded-[20px] p-8 flex flex-col items-center text-center gap-3">
          <h1 className="text-[22px] font-semibold text-on-surface">
            No Shortlisted Teams Selected
          </h1>
          <p className="text-[14px] text-text-secondary max-w-md">
            Shortlist teams from Round 1 Shortlisting Review before Round 2 AGENTXEC evaluation.
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('shortlisting')}
              className="apple-btn-primary mt-2 min-h-10 px-4 rounded-[11px] text-[14px] font-semibold"
            >
              Go to Shortlisting
            </button>
          )}
        </section>
      </main>
    );
  }

  const finalSummary = getTeamFinalSummary(
    selectedTeam,
    eventState,
    activeJudges,
    partitions,
    evaluations
  );

  // Admin Read-Only Comparison & Exception Mode Controls
  if (isAdmin) {
    return (
      <>
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-9 max-w-6xl w-full grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-6 items-start">
          {/* Mobile / Tablet Shortlisted Team Strip */}
          <section className="lg:hidden flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h1 className="text-[22px] tracking-[-0.02em] font-semibold text-on-surface">
                  Round 2 · AGENTXEC
                </h1>
                <p className="text-[12.5px] text-text-secondary">
                  {shortlistedTeams.length} shortlisted teams
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setModeInput(eventState.round2ScoringMode);
                  setExceptionJudgeId(
                    eventState.round2ExceptionJudgeId || activeJudges[0]?.id || 'j1'
                  );
                  setModeReason('');
                  setModeModalOpen(true);
                }}
                className="apple-btn-secondary min-h-9 px-3 rounded-[9px] text-[12px] font-medium whitespace-nowrap"
              >
                Scoring Mode
              </button>
            </div>

            <div className="flex items-stretch gap-2 overflow-x-auto no-scrollbar pb-1">
              {shortlistedTeams.map((team) => {
                const isSelected = team.id === selectedTeam.id;
                const sum = getTeamFinalSummary(
                  team,
                  eventState,
                  activeJudges,
                  partitions,
                  evaluations
                );
                return (
                  <button
                    key={team.id}
                    type="button"
                    onClick={() => setSelectedAgentXecTeamId(team.id)}
                    className={`shrink-0 min-h-[44px] min-w-[164px] max-w-[210px] text-left px-3.5 py-2.5 rounded-[14px] border transition-colors ${
                      isSelected
                        ? 'bg-[#0A84FF]/15 border-[#0A84FF]/60 text-white'
                        : 'bg-white/[0.05] border-white/[0.08] text-text-secondary hover:bg-white/[0.08]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[12px] font-semibold text-[#64D2FF]">
                        {team.id}
                      </span>
                      <span className="text-[12px] font-semibold tabular-nums text-on-surface">
                        {sum.combinedScore === null
                          ? 'Pending'
                          : `${formatScore(sum.combinedScore)}`}
                      </span>
                    </div>
                    <p className="text-[13.5px] font-medium text-on-surface truncate mt-0.5">
                      {team.name}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Desktop Shortlisted Teams Source List */}
          <section className="hidden lg:block apple-card rounded-[20px] overflow-hidden">
            <header className="px-4 py-4 border-b border-white/[0.08] flex items-center justify-between gap-2">
              <div>
                <h1 className="text-[19px] tracking-[-0.015em] font-semibold text-on-surface">
                  Round 2 · AGENTXEC
                </h1>
                <p className="text-[12px] font-medium text-text-secondary mt-0.5">
                  {shortlistedTeams.length} shortlisted teams
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setModeInput(eventState.round2ScoringMode);
                  setExceptionJudgeId(
                    eventState.round2ExceptionJudgeId || activeJudges[0]?.id || 'j1'
                  );
                  setModeReason('');
                  setModeModalOpen(true);
                }}
                className="apple-btn-secondary min-h-8 px-2.5 rounded-[8px] text-[11.5px] font-medium whitespace-nowrap"
              >
                Scoring Mode
              </button>
            </header>

            <div className="divide-y divide-white/[0.07]">
              {shortlistedTeams.map((team) => {
                const isSelected = team.id === selectedTeam.id;
                const sum = getTeamFinalSummary(
                  team,
                  eventState,
                  activeJudges,
                  partitions,
                  evaluations
                );
                return (
                  <button
                    key={team.id}
                    type="button"
                    onClick={() => setSelectedAgentXecTeamId(team.id)}
                    className={`w-full text-left px-4 py-3.5 flex items-center justify-between gap-2 transition-colors ${
                      isSelected ? 'bg-white/[0.09]' : 'hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-[12.5px] font-medium text-[#0A84FF]">
                        {team.id} · {team.problemCode || '—'}
                      </p>
                      <p className="text-[15.5px] font-medium text-on-surface truncate">
                        {team.name}
                      </p>
                      <p className="text-[11.5px] text-text-secondary mt-0.5 tabular-nums">
                        {sum.r2.statusLabel} · R1:{' '}
                        {sum.r1.officialScore === null
                          ? '—'
                          : formatScore(sum.r1.officialScore)}
                      </p>
                    </div>
                    <span className="text-[15px] font-semibold text-on-surface tabular-nums shrink-0">
                      {sum.combinedScore === null
                        ? 'Pending'
                        : `${formatScore(sum.combinedScore)} / 100`}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Right Admin Multi-Judge Comparison */}
          <section className="lg:col-span-2 flex flex-col gap-4">
            <div className="apple-card rounded-[20px] p-5 lg:p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[13px] font-medium text-[#0A84FF]">
                    {selectedTeam.id}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[12px] font-medium ${
                      eventState.round2ScoringMode === 'single_judge_exception'
                        ? 'text-warning'
                        : 'text-[#64D2FF]'
                    }`}
                  >
                    ·{' '}
                    {eventState.round2ScoringMode === 'single_judge_exception'
                      ? `Single-Judge Exception (${eventState.round2ExceptionJudgeId.toUpperCase()})`
                      : 'Normal Two-Judge Average'}
                  </span>
                </div>
                <h2 className="text-[24px] font-semibold text-on-surface mt-1.5">
                  {selectedTeam.name}
                </h2>
              </div>

              <div className="grid grid-cols-3 gap-3 sm:gap-5 w-full sm:w-auto pt-3 sm:pt-0 border-t sm:border-t-0 border-white/[0.08]">
                <div>
                  <p className="text-[11px] text-text-secondary">Round 1</p>
                  <p className="text-[16px] sm:text-[18px] font-semibold text-on-surface tabular-nums">
                    {finalSummary.r1.officialScore === null
                      ? 'Pending'
                      : `${formatScore(finalSummary.r1.officialScore)} / 50`}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-text-secondary">Round 2</p>
                  <p className="text-[16px] sm:text-[18px] font-semibold text-[#0A84FF] tabular-nums">
                    {finalSummary.r2.officialScore === null
                      ? 'Pending'
                      : `${formatScore(finalSummary.r2.officialScore)} / 50`}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-text-secondary">Combined</p>
                  <p className="text-[18px] sm:text-[22px] font-semibold text-on-surface tabular-nums">
                    {finalSummary.combinedScore === null
                      ? 'Pending'
                      : `${formatScore(finalSummary.combinedScore)} / 100`}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {finalSummary.r2.expectedJudgeIds.map((jid) => {
                const judge = activeJudges.find((j) => j.id === jid);
                const rec = finalSummary.r2.judgeRecords.find(
                  (r) => r.judgeId === jid
                );
                const s =
                  (rec?.scores as Round2Scores | undefined) ?? EMPTY_R2_SCORES;

                return (
                  <article
                    key={jid}
                    className="apple-card rounded-[20px] p-5 flex flex-col gap-3"
                  >
                    <header className="flex items-start justify-between pb-3 border-b border-white/[0.08]">
                      <div>
                        <p className="text-[11.5px] font-medium text-[#0A84FF]">
                          Independent Round 2
                        </p>
                        <h3 className="text-[17px] font-semibold text-on-surface">
                          {judge?.name ?? jid.toUpperCase()}
                        </h3>
                      </div>
                      <div className="text-right">
                        <span
                          className={`inline-flex text-[12px] font-semibold ${
                            rec?.status === 'Submitted'
                              ? 'text-success'
                              : rec?.status === 'Draft'
                              ? 'text-[#64D2FF]'
                              : 'text-warning'
                          }`}
                        >
                          {rec?.status ?? 'Pending'}
                        </span>
                        <p className="text-[20px] font-semibold text-on-surface tabular-nums mt-1">
                          {rec ? `${formatScore(rec.total)} / 50` : '— / 50'}
                        </p>
                      </div>
                    </header>

                    <div className="divide-y divide-white/[0.07]">
                      {ROUND_2_CRITERIA.map((c) => (
                        <div
                          key={c.key}
                          className="py-2 flex items-center justify-between text-[13px]"
                        >
                          <span className="text-text-secondary">{c.shortLabel}</span>
                          <span className="font-semibold text-on-surface tabular-nums">
                            {rec
                              ? formatScore(s[c.key as keyof Round2Scores])
                              : '—'}{' '}
                            <span className="text-text-secondary font-normal">
                              / {c.max}
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>

                    <p className="text-[12.5px] text-text-secondary pt-2 border-t border-white/[0.08]">
                      Remarks:{' '}
                      <span className="text-on-surface">
                        {rec?.remarks || 'No remarks recorded.'}
                      </span>
                    </p>
                  </article>
                );
              })}
            </div>
          </section>
        </main>

        {/* Admin Single-Judge Exception Modal */}
        <AppleModal
          open={modeModalOpen}
          onClose={() => setModeModalOpen(false)}
          labelledBy="r2-mode-modal-title"
          maxWidthClass="max-w-md"
        >
          <h2
            id="r2-mode-modal-title"
            className="text-[19px] font-semibold text-on-surface"
          >
            Round 2 Scoring Mode
          </h2>
          <p className="text-[13px] text-text-secondary">
            Normal workflow requires both active judges. Use Single-Judge Exception only if one judge becomes unavailable.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setModeInput('normal_two_judge')}
              className={`min-h-10 py-2 px-3 rounded-[10px] border text-[13px] font-medium whitespace-nowrap ${
                modeInput === 'normal_two_judge'
                  ? 'bg-[#0A84FF]/20 border-[#0A84FF] text-white'
                  : 'bg-white/[0.05] border-white/[0.08] text-text-secondary'
              }`}
            >
              Normal Two-Judge
            </button>
            <button
              type="button"
              onClick={() => setModeInput('single_judge_exception')}
              className={`min-h-10 py-2 px-3 rounded-[10px] border text-[13px] font-medium whitespace-nowrap ${
                modeInput === 'single_judge_exception'
                  ? 'bg-warning/20 border-warning text-warning'
                  : 'bg-white/[0.05] border-white/[0.08] text-text-secondary'
              }`}
            >
              Single-Judge Exception
            </button>
          </div>

          {modeInput === 'single_judge_exception' && (
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-text-secondary">
                Designated Available Judge
              </span>
              <div className="relative">
                <select
                  value={exceptionJudgeId}
                  onChange={(e) => setExceptionJudgeId(e.target.value)}
                  className="appearance-none w-full min-h-10 pl-3 pr-9 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:outline-none"
                >
                  {activeJudges.map((j) => (
                    <option key={j.id} value={j.id} className="bg-[#1C1C1E]">
                      {j.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#98989D] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </label>
          )}

          <textarea
            rows={2}
            value={modeReason}
            onChange={(e) => setModeReason(e.target.value)}
            placeholder="Mandatory audit reason for scoring mode change..."
            className="w-full p-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[13.5px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
          />

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setModeModalOpen(false)}
              className="apple-btn-secondary min-h-10 px-4 rounded-[11px] text-[14px] font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!modeReason.trim()}
              onClick={async () => {
                await setRound2ScoringMode(
                  modeInput,
                  exceptionJudgeId,
                  modeReason
                );
                setModeModalOpen(false);
              }}
              className="apple-btn-primary min-h-10 px-4 rounded-[11px] text-[14px] font-semibold disabled:opacity-45"
            >
              Apply Mode
            </button>
          </div>
        </AppleModal>
      </>
    );
  }

  // Judge Interactive Round 2 Form
  const round2Open = eventState.round2Status === 'in_progress';
  const excludedByException =
    eventState.round2ScoringMode === 'single_judge_exception' &&
    matchedJudge &&
    eventState.round2ExceptionJudgeId !== matchedJudge.id;
  const isSubmitted = ownR2Eval?.status === 'Submitted';
  const isLocked = !round2Open || isSubmitted || Boolean(excludedByException);

  const r2Score = sumRound2(scores);

  const handleScoreChange = (key: keyof Round2Scores, raw: string, max: number) => {
    const parsed = raw === '' ? 0 : parseFloat(raw);
    setScores((prev) => ({ ...prev, [key]: clampScore(parsed, max) }));
  };

  const stepScore = (key: keyof Round2Scores, delta: number, max: number) => {
    setScores((prev) => ({
      ...prev,
      [key]: clampScore(prev[key] + delta, max),
    }));
  };

  return (
    <>
      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-9 max-w-6xl w-full grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-6 items-start">
        {/* Mobile / Tablet Shortlisted Team Strip */}
        <section className="lg:hidden flex flex-col gap-3">
          <div>
            <h1 className="text-[22px] tracking-[-0.02em] font-semibold text-on-surface">
              Round 2 · AGENTXEC
            </h1>
            <p className="text-[12.5px] text-text-secondary">
              {shortlistedTeams.length} shortlisted teams
            </p>
          </div>
          <div className="flex items-stretch gap-2 overflow-x-auto no-scrollbar pb-1">
            {shortlistedTeams.map((team) => {
              const isSelected = team.id === selectedTeam.id;
              const rec = evaluations.find(
                (e) =>
                  e.round === 'round2' &&
                  e.teamId === team.id &&
                  e.judgeId === matchedJudge?.id
              );
              return (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => setSelectedAgentXecTeamId(team.id)}
                  className={`shrink-0 min-h-[44px] min-w-[160px] max-w-[210px] text-left px-3.5 py-2.5 rounded-[14px] border transition-colors ${
                    isSelected
                      ? 'bg-[#0A84FF]/15 border-[#0A84FF]/60 text-white'
                      : 'bg-white/[0.05] border-white/[0.08] text-text-secondary hover:bg-white/[0.08]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] font-semibold text-[#64D2FF]">
                      {team.id}
                    </span>
                    <span className="text-[12px] font-semibold tabular-nums text-on-surface">
                      {rec ? `${formatScore(rec.total)} / 50` : '—'}
                    </span>
                  </div>
                  <p className="text-[13.5px] font-medium text-on-surface truncate mt-0.5">
                    {team.name}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Desktop Shortlisted Team Sidebar */}
        <section className="hidden lg:block apple-card rounded-[20px] overflow-hidden">
          <header className="px-4 py-4 border-b border-white/[0.08]">
            <h1 className="text-[19px] tracking-[-0.015em] font-semibold text-on-surface">
              Round 2 · AGENTXEC
            </h1>
            <p className="text-[12px] font-medium text-text-secondary mt-0.5">
              {shortlistedTeams.length} shortlisted teams
            </p>
          </header>

          <div className="divide-y divide-white/[0.07]">
            {shortlistedTeams.map((team) => {
              const isSelected = team.id === selectedTeam.id;
              const rec = evaluations.find(
                (e) =>
                  e.round === 'round2' &&
                  e.teamId === team.id &&
                  e.judgeId === matchedJudge?.id
              );
              return (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => setSelectedAgentXecTeamId(team.id)}
                  className={`w-full text-left px-4 py-3.5 flex items-center justify-between gap-2 transition-colors ${
                    isSelected ? 'bg-white/[0.09]' : 'hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-mono text-[12.5px] font-medium text-[#0A84FF]">
                      {team.id} · {team.problemCode || '—'}
                    </p>
                    <p className="text-[15.5px] font-medium text-on-surface truncate">
                      {team.name}
                    </p>
                    <p
                      className={`text-[11.5px] font-medium mt-0.5 ${
                        rec?.status === 'Submitted'
                          ? 'text-success'
                          : rec?.status === 'Draft'
                          ? 'text-[#0A84FF]'
                          : 'text-warning'
                      }`}
                    >
                      {rec?.status ?? 'Pending'}
                    </p>
                  </div>
                  <span className="text-[16px] font-semibold text-on-surface tabular-nums shrink-0">
                    {rec ? `${formatScore(rec.total)} / 50` : '—'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-2 flex flex-col gap-4">
          {(!round2Open || excludedByException) && (
            <div className="apple-card rounded-[16px] p-4 border border-warning/30 flex items-center gap-3 text-[13.5px] text-warning">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {excludedByException
                  ? 'Single-Judge Exception Mode is active for the other judge. Your Round 2 editing is disabled.'
                  : eventState.round2Status === 'completed'
                  ? 'Round 2 has been completed and locked by the Admin.'
                  : 'Round 2 has not started yet. Editing unlocks once Admin starts Round 2.'}
              </span>
            </div>
          )}

          <div className="apple-card rounded-[20px] p-5 lg:p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[13px] font-medium text-[#0A84FF]">
                  {selectedTeam.id}
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-[12px] font-semibold ${
                    isSubmitted
                      ? 'text-success'
                      : ownR2Eval?.status === 'Draft'
                      ? 'text-[#64D2FF]'
                      : 'text-warning'
                  }`}
                >
                  {isLocked ? <Lock className="w-3 h-3" /> : null}
                  {ownR2Eval?.status ?? 'Pending'}
                </span>
              </div>
              <h2 className="text-[24px] font-semibold text-on-surface mt-1.5">
                {selectedTeam.name}
              </h2>
            </div>

            <div className="flex items-center gap-4">
              {isSubmitted && round2Open && matchedJudge && !excludedByException && (
                <button
                  type="button"
                  onClick={() =>
                    reopenOwnRound2Evaluation(selectedTeam.id, matchedJudge.id)
                  }
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0A84FF] hover:opacity-80"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Unlock to Edit</span>
                </button>
              )}
              <div className="text-right">
                <p className="text-[11px] text-text-secondary">
                  Your Round 2 Score
                </p>
                <p className="text-[26px] font-semibold text-[#0A84FF] tabular-nums">
                  {formatScore(r2Score)} / 50
                </p>
              </div>
            </div>
          </div>

          <div className="apple-card rounded-[20px] p-5 lg:p-6 divide-y divide-white/[0.08]">
            {ROUND_2_CRITERIA.map((criterion) => {
              const val = scores[criterion.key as keyof Round2Scores];
              const pct = Math.min(100, Math.max(0, (val / criterion.max) * 100));

              return (
                <div key={criterion.key} className="py-4 flex flex-col gap-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <label
                        htmlFor={`r2-${criterion.key}`}
                        className="text-[15.5px] font-medium text-on-surface"
                      >
                        {criterion.label}
                      </label>
                      <p className="text-[12px] text-text-secondary mt-0.5 tabular-nums">
                        Maximum {criterion.max} marks
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="inline-flex items-center rounded-[10px] bg-white/[0.07] border border-white/[0.09] overflow-hidden">
                        <button
                          type="button"
                          disabled={isLocked || val <= 0}
                          onClick={() =>
                            stepScore(
                              criterion.key as keyof Round2Scores,
                              -0.5,
                              criterion.max
                            )
                          }
                          className="w-9 h-9 flex items-center justify-center text-text-secondary hover:text-on-surface disabled:opacity-35"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          id={`r2-${criterion.key}`}
                          type="number"
                          min={0}
                          max={criterion.max}
                          step={0.5}
                          disabled={isLocked}
                          value={val}
                          onChange={(e) =>
                            handleScoreChange(
                              criterion.key as keyof Round2Scores,
                              e.target.value,
                              criterion.max
                            )
                          }
                          className="no-spinner w-14 h-9 px-1 bg-transparent text-on-surface text-[15px] font-semibold text-center tabular-nums focus:outline-none disabled:opacity-60 border-x border-white/[0.08]"
                        />
                        <button
                          type="button"
                          disabled={isLocked || val >= criterion.max}
                          onClick={() =>
                            stepScore(
                              criterion.key as keyof Round2Scores,
                              0.5,
                              criterion.max
                            )
                          }
                          className="w-9 h-9 flex items-center justify-center text-text-secondary hover:text-on-surface disabled:opacity-35"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="text-[13.5px] text-text-secondary tabular-nums w-10">
                        / {criterion.max}
                      </span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={criterion.max}
                    step={0.5}
                    disabled={isLocked}
                    value={val}
                    onChange={(e) =>
                      handleScoreChange(
                        criterion.key as keyof Round2Scores,
                        e.target.value,
                        criterion.max
                      )
                    }
                    className="apple-slider w-full"
                    style={{
                      background: `linear-gradient(to right, #0A84FF 0%, #0A84FF ${pct}%, rgba(255,255,255,0.12) ${pct}%, rgba(255,255,255,0.12) 100%)`,
                    }}
                  />
                </div>
              );
            })}

            <div className="py-4 flex flex-col gap-1.5">
              <label
                htmlFor="r2-remarks"
                className="text-[12px] font-medium text-text-secondary"
              >
                Execution &amp; Demo Remarks
              </label>
              <textarea
                id="r2-remarks"
                rows={2}
                disabled={isLocked}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Optional remarks saved with Round 2 evaluation..."
                className="w-full p-3 rounded-[12px] bg-white/[0.06] text-on-surface border border-white/[0.09] text-[14px] focus:border-[#0A84FF] focus:outline-none disabled:opacity-60"
              />
            </div>

            <div className="hidden lg:flex pt-4 items-center justify-between gap-4">
              <span className="text-[12px] text-text-secondary">
                Stored privately per judge
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={isLocked || saving || !matchedJudge}
                  onClick={async () => {
                    if (!matchedJudge) return;
                    setSaving(true);
                    try {
                      await saveRound2Draft(
                        selectedTeam.id,
                        matchedJudge.id,
                        scores,
                        remarks
                      );
                    } finally {
                      setSaving(false);
                    }
                  }}
                  className="apple-btn-secondary min-h-10 px-4 rounded-[11px] text-[14px] font-medium disabled:opacity-45"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={isLocked || saving || !matchedJudge}
                  onClick={async () => {
                    if (!matchedJudge) return;
                    setSaving(true);
                    try {
                      await submitRound2Evaluation(
                        selectedTeam.id,
                        matchedJudge.id,
                        scores,
                        remarks
                      );
                    } finally {
                      setSaving(false);
                    }
                  }}
                  className="apple-btn-primary min-h-10 px-5 rounded-[11px] text-[14px] font-semibold disabled:opacity-45"
                >
                  {isSubmitted ? 'Submitted' : 'Submit Round 2'}
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="lg:hidden fixed bottom-0 inset-x-0 z-20 apple-chrome-bar border-t border-white/[0.08] px-4 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] flex items-center justify-between gap-2">
        <div>
          <p className="text-[11px] text-text-secondary">Round 2 Score</p>
          <p className="text-[18px] font-semibold text-on-surface tabular-nums leading-tight">
            {formatScore(r2Score)} / 50
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isLocked || saving || !matchedJudge}
            onClick={() =>
              matchedJudge &&
              saveRound2Draft(selectedTeam.id, matchedJudge.id, scores, remarks)
            }
            className="apple-btn-secondary min-h-10 px-3.5 rounded-[11px] text-[13px] font-medium whitespace-nowrap disabled:opacity-45"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={isLocked || saving || !matchedJudge}
            onClick={() =>
              matchedJudge &&
              submitRound2Evaluation(
                selectedTeam.id,
                matchedJudge.id,
                scores,
                remarks
              )
            }
            className="apple-btn-primary min-h-10 px-4 rounded-[11px] text-[13px] font-semibold whitespace-nowrap disabled:opacity-45"
          >
            Submit
          </button>
        </div>
      </footer>
    </>
  );
}
