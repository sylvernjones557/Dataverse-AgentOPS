import { isTeamEligible } from '../utils/teamEligibility';
import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Lock,
  Minus,
  Plus,
  Radio,
  Unlock,
} from 'lucide-react';
import { AppleModal } from '../components/AppleModal';
import { TeamMemberContactsList } from '../components/TeamContactsView';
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
  getJudgeDisplayShortName,
  getTeamFinalSummary,
  isPresenceLive,
  sumRound2,
} from '../utils/scoring';

export function Round2AgentXecView() {
  const {
    activeWorkspaceRole,
    matchedJudge,
    teams,
    eventState,
    publicConfig,
    judges,
    activeJudges,
    judgePresence,
    evaluations,
    selectedAgentXecTeamId,
    setSelectedAgentXecTeamId,
    navigate,
    setActiveEvaluationPresence,
    saveRound2Draft,
    submitRound2Evaluation,
    reopenOwnRound2Evaluation,
    setRound2ScoringMode,
  } = useEvaluation();

  const isAdmin = activeWorkspaceRole === 'admin';
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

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
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Admin Scoring Mode Exception Modal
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
    setSubmitModalOpen(false);
  }, [
    selectedTeam?.id,
    ownR2Eval?.id,
    ownR2Eval?.status,
    ownR2Eval?.scores,
    ownR2Eval?.remarks,
  ]);

  const isRound2JudgeOpen =
    eventState.round2Status === 'in_progress' ||
    (eventState.shortlistConfirmed && eventState.round2Status !== 'completed');

  // Live Judge presence heartbeat for Round 2 collision detection
  useEffect(() => {
    if (
      isAdmin ||
      !matchedJudge ||
      !selectedTeam ||
      !isRound2JudgeOpen
    ) {
      return;
    }
    void setActiveEvaluationPresence(selectedTeam.id, 'round2');
    const heartbeat = window.setInterval(() => {
      void setActiveEvaluationPresence(selectedTeam.id, 'round2');
    }, 30_000);
    return () => {
      window.clearInterval(heartbeat);
      void setActiveEvaluationPresence(null, '');
    };
  }, [
    isAdmin,
    matchedJudge,
    selectedTeam?.id,
    isRound2JudgeOpen,
    setActiveEvaluationPresence,
  ]);

  // Judge portal lock guard: open immediately after shortlist confirmation or when Round 2 is in progress (independent of timer)
  if (!isAdmin && !isRound2JudgeOpen) {
    const isCompleted = eventState.round2Status === 'completed';
    const r1Completed = eventState.round1Status === 'completed';
    const r1InProgress = eventState.round1Status === 'in_progress';

    return (
      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-8 max-w-4xl w-full flex flex-col gap-4">
        <section className="apple-card rounded-[20px] p-8 text-center flex flex-col items-center gap-3">
          <div className="w-11 h-11 rounded-[12px] bg-white/[0.06] border border-white/[0.1] flex items-center justify-center">
            <Lock className="w-5 h-5 text-warning" />
          </div>
          <h1 className="text-[20px] font-semibold text-on-surface">
            {isCompleted
              ? 'Round 2 Completed & Locked'
              : r1InProgress
              ? 'Round 1 Is Currently Active'
              : r1Completed
              ? 'Admin Shortlisting in Progress'
              : 'Round 2 Has Not Started Yet'}
          </h1>
          <p className="text-[14px] text-text-secondary max-w-md">
            {isCompleted
              ? 'Round 2 AGENTXEC has been completed and locked by the Admin. Finalist teams are no longer visible in the Judge portal.'
              : r1InProgress
              ? 'Round 2 AGENTXEC evaluation unlocks after Round 1 concludes, Admin finalizes shortlisted finalists, and starts Round 2.'
              : r1Completed
              ? 'Round 1 is complete and Admin is currently reviewing scores to shortlist finalists for Round 2. Teams will appear here once Round 2 starts.'
              : 'Shortlisted teams and Round 2 scoring criteria will unlock automatically once the Event Admin starts Round 2.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 mt-2">
            <button
              type="button"
              onClick={() => navigate('overview')}
              className="apple-btn-primary min-h-10 px-4 rounded-[11px] text-[13.5px] font-semibold whitespace-nowrap shrink-0"
            >
              Back to Overview
            </button>
            {isCompleted && publicConfig.finalResultsPublished && (
              <button
                type="button"
                onClick={() => navigate('final-results')}
                className="apple-btn-secondary min-h-10 px-4 rounded-[11px] text-[13.5px] font-medium whitespace-nowrap shrink-0"
              >
                View Final Results
              </button>
            )}
          </div>
        </section>
      </main>
    );
  }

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
          {isAdmin ? (
            <button
              type="button"
              onClick={() => navigate('shortlisting')}
              className="apple-btn-primary mt-2 min-h-10 px-4 rounded-[11px] text-[14px] font-semibold whitespace-nowrap shrink-0"
            >
              Go to Shortlisting
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate('overview')}
              className="apple-btn-primary mt-2 min-h-10 px-4 rounded-[11px] text-[14px] font-semibold whitespace-nowrap shrink-0"
            >
              Back to Overview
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
    evaluations
  );

  const activeJudgeIds = new Set(activeJudges.map((j) => j.id));

  const livePresencesForTeam = judgePresence
    .filter(
      (p) =>
        activeJudgeIds.has(p.judgeId) &&
        p.round === 'round2' &&
        p.activeTeamId === selectedTeam.id &&
        isPresenceLive(p, nowMs)
    )
    .map((p) => ({
      judgeId: p.judgeId,
      shortName: getJudgeDisplayShortName(p.judgeId, judges, p.shortName),
    }));

  // Admin Read-Only Multi-Judge Comparison & Exception Mode Controls
  if (isAdmin) {
    const evaluatedJudgeIds = new Set(
      finalSummary.r2.judgeRecords.map((r) => r.judgeId)
    );
    const unevaluatedJudges = activeJudges.filter(
      (j) => !evaluatedJudgeIds.has(j.id)
    );
    const isCollision = livePresencesForTeam.length >= 2;
    const cardColsClass =
      finalSummary.r2.judgeRecords.length >= 3
        ? 'grid-cols-1 lg:grid-cols-3'
        : finalSummary.r2.judgeRecords.length === 2
        ? 'grid-cols-1 lg:grid-cols-2'
        : 'grid-cols-1 max-w-2xl';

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
                <p className="text-[12.5px] text-text-secondary tabular-nums">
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
                className="apple-btn-secondary min-h-9 px-3 rounded-[9px] text-[12px] font-medium whitespace-nowrap shrink-0"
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
                  evaluations
                );
                const teamLiveCount = judgePresence.filter(
                  (p) =>
                    activeJudgeIds.has(p.judgeId) &&
                    p.round === 'round2' &&
                    p.activeTeamId === team.id &&
                    isPresenceLive(p, nowMs)
                ).length;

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
                      <span className="font-mono text-[12px] font-semibold text-[#64D2FF] inline-flex items-center gap-1">
                        {team.id}
                        {teamLiveCount > 0 && (
                          <Radio
                            className={`w-3 h-3 ${
                              teamLiveCount >= 2 ? 'text-warning' : 'text-[#64D2FF]'
                            }`}
                          />
                        )}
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
                <p className="text-[12px] font-medium text-text-secondary mt-0.5 tabular-nums">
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
                className="apple-btn-secondary min-h-8 px-2.5 rounded-[8px] text-[11.5px] font-medium whitespace-nowrap shrink-0"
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
                  evaluations
                );
                const teamLive = judgePresence.filter(
                  (p) =>
                    activeJudgeIds.has(p.judgeId) &&
                    p.round === 'round2' &&
                    p.activeTeamId === team.id &&
                    isPresenceLive(p, nowMs)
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
                      <div className="flex items-center gap-1.5">
                        <p className="font-mono text-[12.5px] font-medium text-[#0A84FF]">
                          {team.id} · {team.problemCode || '—'}
                        </p>
                        {teamLive.length > 0 && (
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] text-[10px] font-semibold ${
                              teamLive.length >= 2
                                ? 'bg-warning/15 text-warning border border-warning/35'
                                : 'bg-[#64D2FF]/15 text-[#64D2FF] border border-[#64D2FF]/35'
                            }`}
                          >
                            <Radio className="w-2.5 h-2.5" />
                            {teamLive.length >= 2 ? 'Collision' : 'Live'}
                          </span>
                        )}
                      </div>
                      <p className="text-[15.5px] font-medium text-on-surface truncate">
                        {team.name}
                      </p>
                      <p className="text-[11.5px] text-text-secondary mt-0.5 tabular-nums">
                        {sum.r2.submittedRecords.length > 0
                          ? `${sum.r2.submittedRecords.length} judge${
                              sum.r2.submittedRecords.length === 1 ? '' : 's'
                            } · R2 ${formatScore(sum.r2.officialScore ?? 0)}`
                          : sum.r2.statusLabel}{' '}
                        · R1:{' '}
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
                      : finalSummary.r2.submittedRecords.length > 0
                      ? `Averaged across ${finalSummary.r2.submittedRecords.length} ${
                          finalSummary.r2.submittedRecords.length === 1
                            ? 'Judge'
                            : 'Judges'
                        }`
                      : 'Open Multi-Judge Evaluation'}
                  </span>
                </div>
                <h2 className="text-[24px] font-semibold text-on-surface mt-1.5">
                  {selectedTeam.name}
                </h2>
                {selectedTeam.collegeName && (
                  <p className="text-[13px] text-text-secondary mt-0.5">
                    {selectedTeam.collegeName}
                    {selectedTeam.departmentName
                      ? ` · ${selectedTeam.departmentName}`
                      : ''}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3 sm:gap-5 w-full sm:w-auto pt-3 sm:pt-0 border-t sm:border-t-0 border-white/[0.08]">
                <div>
                  <p className="text-[11px] text-text-secondary">Round 1 Avg</p>
                  <p className="text-[16px] sm:text-[18px] font-semibold text-on-surface tabular-nums">
                    {finalSummary.r1.officialScore === null
                      ? 'Pending'
                      : `${formatScore(finalSummary.r1.officialScore)} / 50`}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-text-secondary">Round 2 Avg</p>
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
              <div className="w-full">
                <TeamMemberContactsList team={selectedTeam} />
              </div>
            </div>

            {/* Live Round 2 Judge Activity / Collision Banner */}
            {livePresencesForTeam.length > 0 && (
              <section
                className={`apple-card rounded-[16px] p-4 border flex items-center gap-3 text-[13.5px] ${
                  isCollision
                    ? 'border-warning/40 bg-warning/10 text-warning'
                    : 'border-[#64D2FF]/35 bg-[#64D2FF]/10 text-[#64D2FF]'
                }`}
              >
                <Radio className="w-4 h-4 shrink-0" />
                <span>
                  {isCollision ? (
                    <>
                      <strong>Live Round 2 Judge Collision Detected:</strong>{' '}
                      {livePresencesForTeam.map((l) => l.shortName).join(' & ')}{' '}
                      are currently evaluating {selectedTeam.id} simultaneously.
                    </>
                  ) : (
                    <>
                      <strong>Live Round 2 Activity:</strong>{' '}
                      {livePresencesForTeam[0].shortName} is currently
                      evaluating {selectedTeam.id} right now.
                    </>
                  )}
                </span>
              </section>
            )}

            {/* Evaluated Judges Detailed Breakdown (only judges who evaluated this team) */}
            {finalSummary.r2.judgeRecords.length === 0 ? (
              <section className="apple-card rounded-[20px] p-8 text-center flex flex-col items-center gap-2">
                <p className="text-[17px] font-semibold text-on-surface">
                  No Round 2 Judge Evaluations Recorded Yet
                </p>
                <p className="text-[13.5px] text-text-secondary max-w-md">
                  Once any judge saves or submits Round 2 marks for{' '}
                  {selectedTeam.id}, their detailed criterion breakdown and the
                  averaged Round 2 score will appear here.
                </p>
              </section>
            ) : (
              <div className={`grid gap-4 ${cardColsClass}`}>
                {finalSummary.r2.judgeRecords.map((rec) => {
                  const judge = judges.find((j) => j.id === rec.judgeId);
                  const s =
                    (rec.scores as Round2Scores | undefined) ?? EMPTY_R2_SCORES;
                  const displayName =
                    judge?.name ??
                    getJudgeDisplayShortName(
                      rec.judgeId,
                      judges,
                      rec.judgeShortName
                    );

                  return (
                    <article
                      key={rec.judgeId}
                      className="apple-card rounded-[20px] p-5 flex flex-col gap-3"
                    >
                      <header className="flex items-start justify-between pb-3 border-b border-white/[0.08]">
                        <div>
                          <p className="text-[11.5px] font-medium text-[#0A84FF]">
                            Independent Round 2
                          </p>
                          <h3 className="text-[17px] font-semibold text-on-surface">
                            {displayName}
                          </h3>
                        </div>
                        <div className="text-right">
                          <span
                            className={`inline-flex text-[12px] font-semibold ${
                              rec.status === 'Submitted'
                                ? 'text-success'
                                : 'text-[#64D2FF]'
                            }`}
                          >
                            {rec.status}
                          </span>
                          <p className="text-[20px] font-semibold text-on-surface tabular-nums mt-1">
                            {formatScore(rec.total)} / 50
                          </p>
                        </div>
                      </header>

                      <div className="divide-y divide-white/[0.07]">
                        {ROUND_2_CRITERIA.map((c) => (
                          <div
                            key={c.key}
                            className="py-2 flex items-center justify-between text-[13px]"
                          >
                            <span className="text-text-secondary">
                              {c.shortLabel}
                            </span>
                            <span className="font-semibold text-on-surface tabular-nums">
                              {formatScore(s[c.key as keyof Round2Scores])}{' '}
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
                          {rec.remarks || 'No remarks recorded.'}
                        </span>
                      </p>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Final Averaged Round 2 Score & Combined Total Summary Card */}
            <section
              className="apple-card rounded-[20px] p-5 lg:p-6 flex flex-wrap items-center justify-between gap-4 border-[#0A84FF]/25"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 100% 0%, rgba(10, 132, 255, 0.14), transparent 55%)',
              }}
            >
              <div className="flex flex-col gap-1.5">
                <p className="text-[12px] font-semibold uppercase tracking-wider text-[#64D2FF]">
                  Final Averaged Round 2 Score · {selectedTeam.id}
                </p>
                {finalSummary.r2.submittedRecords.length > 0 ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2 mt-0.5">
                      {finalSummary.r2.submittedRecords.map((rec) => (
                        <span
                          key={rec.judgeId}
                          className="text-[12px] font-medium px-2.5 py-1 rounded-[8px] bg-white/[0.06] border border-white/[0.09] text-on-surface tabular-nums"
                        >
                          {getJudgeDisplayShortName(
                            rec.judgeId,
                            judges,
                            rec.judgeShortName
                          )}
                          : {formatScore(rec.total)} / 50
                        </span>
                      ))}
                    </div>
                    <p className="text-[12.5px] text-text-secondary">
                      {eventState.round2ScoringMode === 'single_judge_exception'
                        ? `Single-Judge Exception applied (${eventState.round2ExceptionJudgeId.toUpperCase()}).`
                        : `Average of ${
                            finalSummary.r2.submittedRecords.length
                          } submitted judge ${
                            finalSummary.r2.submittedRecords.length === 1
                              ? 'evaluation'
                              : 'evaluations'
                          }${
                            finalSummary.r2.submittedRecords.length > 1
                              ? ` ((${finalSummary.r2.submittedRecords
                                  .map((r) => formatScore(r.total))
                                  .join(' + ')}) / ${
                                  finalSummary.r2.submittedRecords.length
                                })`
                              : ''
                          }.`}
                      {eventState.round2ScoringMode !== 'single_judge_exception' &&
                      unevaluatedJudges.length > 0
                        ? ` Not evaluated by: ${unevaluatedJudges
                            .map((j) => j.shortName)
                            .join(', ')}.`
                        : ''}
                    </p>
                  </>
                ) : (
                  <p className="text-[13px] text-text-secondary">
                    Awaiting at least 1 submitted Round 2 judge evaluation to
                    finalize the averaged Round 2 and combined score.
                    {unevaluatedJudges.length > 0
                      ? ` Active judges not yet submitted: ${unevaluatedJudges
                          .map((j) => j.shortName)
                          .join(', ')}.`
                      : ''}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-6 text-right">
                <div>
                  <p className="text-[11.5px] font-medium text-text-secondary">
                    Official R2 Avg
                  </p>
                  <p className="text-[26px] lg:text-[30px] leading-tight font-semibold text-[#64D2FF] tabular-nums">
                    {finalSummary.r2.officialScore === null
                      ? 'Pending'
                      : formatScore(finalSummary.r2.officialScore)}{' '}
                    {finalSummary.r2.officialScore !== null && (
                      <span className="text-[14px] text-text-secondary font-normal">
                        / 50
                      </span>
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-[11.5px] font-medium text-text-secondary">
                    Combined Total
                  </p>
                  <p className="text-[28px] lg:text-[34px] leading-tight font-semibold text-on-surface tabular-nums">
                    {finalSummary.combinedScore === null
                      ? 'Pending'
                      : formatScore(finalSummary.combinedScore)}{' '}
                    {finalSummary.combinedScore !== null && (
                      <span className="text-[15px] text-text-secondary font-normal">
                        / 100
                      </span>
                    )}
                  </p>
                </div>
              </div>
            </section>
          </section>
        </main>

        {/* Admin Scoring Mode Modal */}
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
            Normal open multi-judge workflow averages all submitted judges (1 to 3). Use Single-Judge Exception only if Round 2 scoring must be restricted to a single designated judge.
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
              Normal Multi-Judge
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

  // Judge Interactive Round 2 Form (frictionless access independent of Round 2 countdown timer)
  const round2Open = isRound2JudgeOpen;
  const excludedByException =
    eventState.round2ScoringMode === 'single_judge_exception' &&
    matchedJudge &&
    eventState.round2ExceptionJudgeId !== matchedJudge.id;
  const isSubmitted = ownR2Eval?.status === 'Submitted';
  const isLocked = !round2Open || isSubmitted || Boolean(excludedByException);

  const otherLivePresences = livePresencesForTeam.filter(
    (l) => l.judgeId !== matchedJudge?.id
  );
  const peerRecords = finalSummary.r2.judgeRecords.filter(
    (r) => r.judgeId !== matchedJudge?.id
  );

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
            <p className="text-[12.5px] text-text-secondary tabular-nums">
              {shortlistedTeams.length} shortlisted teams · Open Multi-Judge Pool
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
              const peers = evaluations.filter(
                (e) =>
                  e.round === 'round2' &&
                  e.teamId === team.id &&
                  e.judgeId !== matchedJudge?.id &&
                  activeJudgeIds.has(e.judgeId)
              );
              const teamLiveOthers = judgePresence.filter(
                (p) =>
                  activeJudgeIds.has(p.judgeId) &&
                  p.round === 'round2' &&
                  p.activeTeamId === team.id &&
                  p.judgeId !== matchedJudge?.id &&
                  isPresenceLive(p, nowMs)
              );

              return (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => setSelectedAgentXecTeamId(team.id)}
                  className={`shrink-0 min-h-[44px] min-w-[168px] max-w-[220px] text-left px-3.5 py-2.5 rounded-[14px] border transition-colors ${
                    isSelected
                      ? 'bg-[#0A84FF]/15 border-[#0A84FF]/60 text-white'
                      : 'bg-white/[0.05] border-white/[0.08] text-text-secondary hover:bg-white/[0.08]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] font-semibold text-[#64D2FF] inline-flex items-center gap-1">
                      {team.id}
                      {teamLiveOthers.length > 0 && (
                        <Radio className="w-3 h-3 text-warning" />
                      )}
                    </span>
                    <span className="text-[12px] font-semibold tabular-nums text-on-surface">
                      {rec ? `${formatScore(rec.total)} / 50` : '—'}
                    </span>
                  </div>
                  <p className="text-[13.5px] font-medium text-on-surface truncate mt-0.5">
                    {team.name}
                  </p>
                  {peers.length > 0 && (
                    <p className="text-[10.5px] text-[#64D2FF] truncate mt-0.5 tabular-nums">
                      Already Evaluated ·{' '}
                      {getJudgeDisplayShortName(
                        peers[0].judgeId,
                        judges,
                        peers[0].judgeShortName
                      )}
                      : {formatScore(peers[0].total)}
                    </p>
                  )}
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
            <p className="text-[12px] font-medium text-text-secondary mt-0.5 tabular-nums">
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
              const peers = evaluations.filter(
                (e) =>
                  e.round === 'round2' &&
                  e.teamId === team.id &&
                  e.judgeId !== matchedJudge?.id &&
                  activeJudgeIds.has(e.judgeId)
              );
              const teamLiveOthers = judgePresence.filter(
                (p) =>
                  activeJudgeIds.has(p.judgeId) &&
                  p.round === 'round2' &&
                  p.activeTeamId === team.id &&
                  p.judgeId !== matchedJudge?.id &&
                  isPresenceLive(p, nowMs)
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
                    <div className="flex items-center gap-1.5">
                      <p className="font-mono text-[12.5px] font-medium text-[#0A84FF]">
                        {team.id} · {team.problemCode || '—'}
                      </p>
                      {teamLiveOthers.length > 0 && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] bg-warning/15 border border-warning/35 text-[10px] font-semibold text-warning">
                          <Radio className="w-2.5 h-2.5" />
                          Live
                        </span>
                      )}
                    </div>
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
                    {peers.length > 0 && (
                      <p className="text-[11px] text-[#64D2FF] truncate mt-0.5 tabular-nums">
                        Already Evaluated ·{' '}
                        {peers
                          .map(
                            (p) =>
                              `${getJudgeDisplayShortName(
                                p.judgeId,
                                judges,
                                p.judgeShortName
                              )}: ${formatScore(p.total)}`
                          )
                          .join(', ')}
                      </p>
                    )}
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
                  ? 'Single-Judge Exception Mode is active for the designated judge. Your Round 2 editing is disabled.'
                  : eventState.round2Status === 'completed'
                  ? 'Round 2 has been completed and locked by the Admin.'
                  : 'Round 2 unlocks once Admin confirms the Round 1 shortlist.'}
              </span>
            </div>
          )}

          <div className="apple-card rounded-[20px] p-5 lg:p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[13px] font-medium text-[#0A84FF]">
                  {selectedTeam.id}
                </span>
                <span className="font-mono text-[12px] font-medium text-text-secondary bg-white/[0.06] px-2 py-0.5 rounded-[6px] border border-white/[0.08]">
                  {selectedTeam.problemCode || 'No Chit'}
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
              {selectedTeam.collegeName && (
                <p className="text-[13px] text-text-secondary mt-0.5">
                  {selectedTeam.collegeName}
                  {selectedTeam.departmentName
                    ? ` · ${selectedTeam.departmentName}`
                    : ''}
                </p>
              )}
            </div>

            <div className="flex items-center gap-4">
              {isSubmitted && round2Open && matchedJudge && !excludedByException && (
                <button
                  type="button"
                  onClick={() =>
                    reopenOwnRound2Evaluation(selectedTeam.id, matchedJudge.id)
                  }
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0A84FF] hover:opacity-80 whitespace-nowrap shrink-0"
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
            <div className="w-full">
              <TeamMemberContactsList team={selectedTeam} />
            </div>
          </div>

          {/* Live Round 2 Judge Collision Notice */}
          {otherLivePresences.length > 0 && (
            <section className="apple-card rounded-[16px] p-4 border border-warning/40 bg-warning/10 flex items-start gap-3 text-[13.5px] text-warning">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="flex flex-col gap-0.5">
                <p className="font-semibold flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5" />
                  Live Judge Collision Notice
                </p>
                <p className="text-[13px] text-on-surface/90">
                  {otherLivePresences.map((p) => p.shortName).join(' & ')}{' '}
                  {otherLivePresences.length === 1 ? 'is' : 'are'} currently
                  evaluating {selectedTeam.id} in Round 2 right now. You can
                  still submit your own independent evaluation below — scores are
                  averaged automatically.
                </p>
              </div>
            </section>
          )}

          {/* Already Evaluated by Peer Judges Banner */}
          {peerRecords.length > 0 && (
            <section className="apple-card rounded-[16px] p-4 border border-[#64D2FF]/30 bg-[#0A84FF]/[0.08] flex flex-col gap-2">
              <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#64D2FF]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Already Evaluated by{' '}
                  {peerRecords
                    .map((r) =>
                      getJudgeDisplayShortName(
                        r.judgeId,
                        judges,
                        r.judgeShortName
                      )
                    )
                    .join(', ')}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {peerRecords.map((rec) => (
                  <span
                    key={rec.judgeId}
                    className="text-[12px] font-medium px-2.5 py-1 rounded-[8px] bg-white/[0.06] border border-white/[0.09] text-on-surface tabular-nums"
                  >
                    {getJudgeDisplayShortName(
                      rec.judgeId,
                      judges,
                      rec.judgeShortName
                    )}{' '}
                    · {rec.status} · {formatScore(rec.total)} / 50
                  </span>
                ))}
              </div>
              <p className="text-[12px] text-text-secondary">
                You can add your own independent Round 2 marks below on top of
                existing evaluations; all submitted judge marks for this team
                are averaged.
              </p>
            </section>
          )}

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
                          aria-label={`Decrease ${criterion.label}`}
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
                          inputMode="decimal"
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
                          aria-label={`Increase ${criterion.label}`}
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
                    aria-label={`${criterion.label} slider`}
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
                Saved independently per judge · Averaged automatically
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
                  className="apple-btn-secondary min-h-10 px-4 rounded-[11px] text-[14px] font-medium whitespace-nowrap shrink-0 disabled:opacity-45"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={isLocked || saving || !matchedJudge}
                  onClick={() => setSubmitModalOpen(true)}
                  className="apple-btn-primary min-h-10 px-5 rounded-[11px] text-[14px] font-semibold whitespace-nowrap shrink-0 disabled:opacity-45"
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
            className="apple-btn-secondary min-h-10 px-3.5 rounded-[11px] text-[13px] font-medium whitespace-nowrap shrink-0 disabled:opacity-45"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={isLocked || saving || !matchedJudge}
            onClick={() => setSubmitModalOpen(true)}
            className="apple-btn-primary min-h-10 px-4 rounded-[11px] text-[13px] font-semibold whitespace-nowrap shrink-0 disabled:opacity-45"
          >
            {isSubmitted ? 'Submitted' : 'Submit'}
          </button>
        </div>
      </footer>

      {/* Confirm Round 2 Submission Dialog */}
      <AppleModal
        open={Boolean(submitModalOpen && matchedJudge)}
        onClose={() => setSubmitModalOpen(false)}
        labelledBy="r2-submit-modal-title"
        maxWidthClass="max-w-md"
      >
        <h2
          id="r2-submit-modal-title"
          className="text-[19px] font-semibold text-on-surface"
        >
          Submit Round 2 Evaluation?
        </h2>
        <p className="text-[14px] leading-5 text-text-secondary">
          Submitting{' '}
          <span className="text-on-surface font-semibold tabular-nums">
            {formatScore(r2Score)} / 50
          </span>{' '}
          for{' '}
          <span className="text-on-surface font-semibold">
            {selectedTeam.id} — {selectedTeam.name}
          </span>
          . Your Round 2 marks are saved independently and averaged with any
          other judges evaluating this team.
        </p>
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => setSubmitModalOpen(false)}
            className="apple-btn-secondary min-h-10 px-4 rounded-[11px] text-[14px] font-medium whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving || !matchedJudge}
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
                setSubmitModalOpen(false);
                navigate('overview');
              } finally {
                setSaving(false);
              }
            }}
            className="apple-btn-primary min-h-10 px-4 rounded-[11px] text-[14px] font-semibold whitespace-nowrap shrink-0 disabled:opacity-45"
          >
            Confirm Submission
          </button>
        </div>
      </AppleModal>
    </>
  );
}
