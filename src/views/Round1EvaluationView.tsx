import { isTeamEligible } from '../utils/teamEligibility';
import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  Minus,
  Plus,
  Radio,
  Unlock,
} from 'lucide-react';
import { AppleModal } from '../components/AppleModal';
import { useEvaluation } from '../context/EvaluationContext';
import { EMPTY_R1_SCORES } from '../data/defaults';
import {
  ROUND_1_CRITERIA,
  RecommendationOption,
  Round1Scores,
} from '../types/evaluation';
import {
  clampScore,
  compareTeamIds,
  formatScore,
  getJudgeDisplayShortName,
  getTeamRound1Summary,
  isPresenceLive,
  sumRound1,
} from '../utils/scoring';

const RECOMMENDATIONS: RecommendationOption[] = [
  'Shortlist',
  'Hold',
  'Do Not Shortlist',
];

export function Round1EvaluationView() {
  const {
    activeWorkspaceRole,
    matchedJudge,
    teams,
    eventState,
    judges,
    activeJudges,
    judgePresence,
    evaluations,
    problemStatements,
    selectedTeamId,
    navigate,
    setActiveEvaluationPresence,
    saveRound1Draft,
    submitRound1Evaluation,
    reopenOwnRound1Evaluation,
  } = useEvaluation();

  const isAdmin = activeWorkspaceRole === 'admin';
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const sortedTeams = useMemo(
    () =>
      teams
        .filter(isTeamEligible)
        .sort((a, b) => compareTeamIds(a.id, b.id)),
    [teams]
  );

  const teamIndex = sortedTeams.findIndex((t) => t.id === selectedTeamId);
  const team = sortedTeams[teamIndex >= 0 ? teamIndex : 0];

  const problem = useMemo(
    () => problemStatements.find((p) => p.code === team?.problemCode),
    [problemStatements, team?.problemCode]
  );

  const ownEval = useMemo(() => {
    if (!team || !matchedJudge) return undefined;
    return evaluations.find(
      (e) =>
        e.round === 'round1' &&
        e.teamId === team.id &&
        e.judgeId === matchedJudge.id
    );
  }, [evaluations, team, matchedJudge]);

  const [scores, setScores] = useState<Round1Scores>(
    (ownEval?.scores as Round1Scores) ?? { ...EMPTY_R1_SCORES }
  );
  const [recommendation, setRecommendation] = useState<RecommendationOption>(
    ownEval?.recommendation ?? ''
  );
  const [remarks, setRemarks] = useState<string>(ownEval?.remarks ?? '');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setScores((ownEval?.scores as Round1Scores) ?? { ...EMPTY_R1_SCORES });
    setRecommendation(ownEval?.recommendation ?? '');
    setRemarks(ownEval?.remarks ?? '');
    setModalOpen(false);
  }, [team?.id, ownEval?.id, ownEval?.status, ownEval?.scores, ownEval?.remarks, ownEval?.recommendation]);

  // Live Judge presence heartbeat for Round 1 collision detection
  useEffect(() => {
    if (
      isAdmin ||
      !matchedJudge ||
      !team ||
      eventState.round1Status !== 'in_progress'
    ) {
      return;
    }
    void setActiveEvaluationPresence(team.id, 'round1');
    const heartbeat = window.setInterval(() => {
      void setActiveEvaluationPresence(team.id, 'round1');
    }, 30_000);
    return () => {
      window.clearInterval(heartbeat);
      void setActiveEvaluationPresence(null, '');
    };
  }, [
    isAdmin,
    matchedJudge,
    team?.id,
    eventState.round1Status,
    setActiveEvaluationPresence,
  ]);

  if (!isAdmin && eventState.round1Status !== 'in_progress') {
    const isCompleted = eventState.round1Status === 'completed';
    return (
      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-8 max-w-4xl w-full flex flex-col gap-4">
        <section className="apple-card rounded-[20px] p-8 text-center flex flex-col items-center gap-3">
          <div className="w-11 h-11 rounded-[12px] bg-white/[0.06] border border-white/[0.1] flex items-center justify-center">
            <Lock className="w-5 h-5 text-warning" />
          </div>
          <h1 className="text-[20px] font-semibold text-on-surface">
            {isCompleted
              ? 'Round 1 Completed — Admin Shortlisting in Progress'
              : 'Round 1 Has Not Started Yet'}
          </h1>
          <p className="text-[14px] text-text-secondary max-w-md">
            {isCompleted
              ? 'Round 1 has been locked by the Admin. Teams are no longer visible in the Judge portal while Admin reviews scores and finalizes the Round 2 shortlist.'
              : 'Teams and evaluation rubrics will unlock automatically once the Event Admin starts Round 1.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('overview')}
            className="apple-btn-primary mt-2 min-h-10 px-4 rounded-[11px] text-[13.5px] font-semibold"
          >
            Back to Overview
          </button>
        </section>
      </main>
    );
  }

  if (!team) {
    return (
      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-8 max-w-4xl w-full flex flex-col gap-4">
        <section className="apple-card rounded-[20px] p-8 text-center">
          <h1 className="text-[20px] font-semibold text-on-surface">
            No Teams Available
          </h1>
          <p className="text-[14px] text-text-secondary mt-1">
            Teams will appear here once registered and approved.
          </p>
        </section>
      </main>
    );
  }

  const prevTeam = teamIndex > 0 ? sortedTeams[teamIndex - 1] : null;
  const nextTeam =
    teamIndex >= 0 && teamIndex < sortedTeams.length - 1
      ? sortedTeams[teamIndex + 1]
      : null;

  const r1Summary = getTeamRound1Summary(team, activeJudges, evaluations);

  const activeJudgeIds = new Set(activeJudges.map((j) => j.id));

  const livePresencesForTeam = judgePresence
    .filter(
      (p) =>
        activeJudgeIds.has(p.judgeId) &&
        p.round === 'round1' &&
        p.activeTeamId === team.id &&
        isPresenceLive(p, nowMs)
    )
    .map((p) => ({
      judgeId: p.judgeId,
      shortName: getJudgeDisplayShortName(p.judgeId, judges, p.shortName),
    }));

  // Admin read-only multi-judge inspector (shows only judges who evaluated + Final Averaged Score)
  if (isAdmin) {
    const evaluatedJudgeIds = new Set(r1Summary.judgeRecords.map((r) => r.judgeId));
    const unevaluatedJudges = activeJudges.filter(
      (j) => !evaluatedJudgeIds.has(j.id)
    );
    const isCollision = livePresencesForTeam.length >= 2;

    const cardColsClass =
      r1Summary.judgeRecords.length >= 3
        ? 'grid-cols-1 lg:grid-cols-3'
        : r1Summary.judgeRecords.length === 2
        ? 'grid-cols-1 lg:grid-cols-2'
        : 'grid-cols-1 max-w-2xl';

    return (
      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-9 max-w-6xl w-full flex flex-col gap-5">
        <section
          className="apple-card rounded-[20px] p-5 lg:p-6 flex flex-col gap-3"
          style={{
            backgroundImage:
              'radial-gradient(circle at 0% 0%, rgba(10, 132, 255, 0.12), transparent 55%)',
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[13px] font-medium text-[#64D2FF]">
                  {team.id}
                </span>
                <span className="font-mono text-[12px] font-medium text-text-secondary bg-white/[0.06] px-2 py-0.5 rounded-[6px] border border-white/[0.08]">
                  {team.problemCode || 'No Chit Assigned'}
                </span>
                <span className="text-[12px] font-medium text-text-secondary">
                  · Admin Read-Only Review
                </span>
              </div>
              <h1 className="text-[24px] lg:text-[28px] leading-[30px] lg:leading-[34px] tracking-[-0.02em] font-semibold text-on-surface mt-1.5">
                {team.name}
              </h1>
              {team.collegeName && (
                <p className="text-[13.5px] font-medium text-[#98989D] mt-0.5">
                  {team.collegeName}
                  {team.departmentName ? ` · ${team.departmentName}` : ''}
                </p>
              )}
              <p className="text-[14px] text-text-secondary mt-1">
                Members: {team.members.join(', ')}
              </p>
              {problem && (
                <p className="text-[13px] text-text-secondary mt-2">
                  <span className="text-on-surface font-medium">{problem.code}:</span>{' '}
                  {problem.title}
                </p>
              )}
            </div>

            <div className="flex flex-col sm:items-end gap-2.5">
              <div className="sm:text-right">
                <p className="text-[12px] font-medium text-text-secondary">
                  {r1Summary.submittedRecords.length > 0
                    ? `Averaged across ${r1Summary.submittedRecords.length} ${
                        r1Summary.submittedRecords.length === 1 ? 'Judge' : 'Judges'
                      }`
                    : 'Open Multi-Judge Evaluation'}
                </p>
                <p className="text-[18px] font-semibold text-on-surface tabular-nums mt-0.5">
                  Final R1 Avg:{' '}
                  {r1Summary.officialScore === null
                    ? 'Pending'
                    : `${formatScore(r1Summary.officialScore)} / 50`}
                </p>
              </div>
              <div className="inline-flex items-center bg-white/[0.06] border border-white/[0.08] rounded-[10px] p-0.5 self-start sm:self-end">
                <button
                  type="button"
                  disabled={!prevTeam}
                  onClick={() => prevTeam && navigate('evaluate-r1', prevTeam.id)}
                  className="inline-flex items-center gap-1 min-h-9 px-3 py-1 rounded-[8px] text-text-secondary hover:text-on-surface disabled:opacity-35 text-[12px] font-medium whitespace-nowrap"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>{prevTeam ? prevTeam.id : 'Prev'}</span>
                </button>
                <span className="w-px h-4 bg-white/[0.1]" />
                <button
                  type="button"
                  disabled={!nextTeam}
                  onClick={() => nextTeam && navigate('evaluate-r1', nextTeam.id)}
                  className="inline-flex items-center gap-1 min-h-9 px-3 py-1 rounded-[8px] text-text-secondary hover:text-on-surface disabled:opacity-35 text-[12px] font-medium whitespace-nowrap"
                >
                  <span>{nextTeam ? nextTeam.id : 'Next'}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Live Judge Activity / Collision Banner */}
        {livePresencesForTeam.length > 0 && (
          <section
            className={`apple-card rounded-[16px] p-4 border flex items-center gap-3 text-[13.5px] ${
              isCollision
                ? 'border-warning/40 bg-warning/10 text-warning'
                : 'border-[#64D2FF]/35 bg-[#64D2FF]/10 text-[#64D2FF]'
            }`}
          >
            <Radio className="w-4 h-4 shrink-0 animate-pulse" />
            <span>
              {isCollision ? (
                <>
                  <strong>Live Judge Collision Detected:</strong>{' '}
                  {livePresencesForTeam.map((l) => l.shortName).join(' & ')} are
                  currently evaluating {team.id} simultaneously.
                </>
              ) : (
                <>
                  <strong>Live Activity:</strong>{' '}
                  {livePresencesForTeam[0].shortName} is currently evaluating{' '}
                  {team.id} right now.
                </>
              )}
            </span>
          </section>
        )}

        {/* Evaluated Judges Detailed Breakdown (only judges who evaluated this team) */}
        {r1Summary.judgeRecords.length === 0 ? (
          <section className="apple-card rounded-[20px] p-8 text-center flex flex-col items-center gap-2">
            <p className="text-[17px] font-semibold text-on-surface">
              No Judge Evaluations Recorded Yet
            </p>
            <p className="text-[13.5px] text-text-secondary max-w-md">
              Once any judge saves or submits marks for {team.id}, their detailed
              criterion breakdown and averaged Round 1 score will appear here.
            </p>
          </section>
        ) : (
          <section className={`grid ${cardColsClass} gap-5`}>
            {r1Summary.judgeRecords.map((rec) => {
              const judgeObj = judges.find((j) => j.id === rec.judgeId);
              const s = (rec.scores as Round1Scores | undefined) ?? EMPTY_R1_SCORES;
              const displayName =
                judgeObj?.name ??
                getJudgeDisplayShortName(rec.judgeId, judges, rec.judgeShortName);

              return (
                <article
                  key={rec.judgeId}
                  className="apple-card rounded-[20px] p-5 lg:p-6 flex flex-col gap-4"
                >
                  <header className="flex items-start justify-between pb-3 border-b border-white/[0.08]">
                    <div>
                      <p className="text-[12px] font-medium text-[#0A84FF]">
                        Independent Judge Score
                      </p>
                      <h2 className="text-[18px] font-semibold text-on-surface">
                        {displayName}
                      </h2>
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
                      <p className="text-[22px] font-semibold text-on-surface tabular-nums mt-1">
                        {formatScore(rec.total)} / 50
                      </p>
                    </div>
                  </header>

                  <div className="divide-y divide-white/[0.07]">
                    {ROUND_1_CRITERIA.map((c) => (
                      <div
                        key={c.key}
                        className="py-2.5 flex items-center justify-between text-[13.5px]"
                      >
                        <span className="text-text-secondary">{c.label}</span>
                        <span className="font-semibold text-on-surface tabular-nums">
                          {formatScore(s[c.key as keyof Round1Scores])}{' '}
                          <span className="text-text-secondary font-normal">
                            / {c.max}
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-white/[0.08] flex flex-col gap-1.5 text-[13px]">
                    <p className="text-text-secondary">
                      Recommendation:{' '}
                      <span className="text-on-surface font-medium">
                        {rec.recommendation || 'None'}
                      </span>
                    </p>
                    <p className="text-text-secondary">
                      Remarks:{' '}
                      <span className="text-on-surface">
                        {rec.remarks || 'No remarks recorded.'}
                      </span>
                    </p>
                  </div>
                </article>
              );
            })}
          </section>
        )}

        {/* Final Averaged Team Score Summary Card at bottom */}
        <section
          className="apple-card rounded-[20px] p-5 lg:p-6 flex flex-wrap items-center justify-between gap-4 border-[#0A84FF]/25"
          style={{
            backgroundImage:
              'radial-gradient(circle at 100% 0%, rgba(10, 132, 255, 0.14), transparent 55%)',
          }}
        >
          <div className="flex flex-col gap-1.5">
            <p className="text-[12px] font-semibold uppercase tracking-wider text-[#64D2FF]">
              Final Averaged Round 1 Score · {team.id}
            </p>
            {r1Summary.submittedRecords.length > 0 ? (
              <>
                <div className="flex flex-wrap items-center gap-2 mt-0.5">
                  {r1Summary.submittedRecords.map((rec) => (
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
                  Average of {r1Summary.submittedRecords.length} submitted judge{' '}
                  {r1Summary.submittedRecords.length === 1
                    ? 'evaluation'
                    : 'evaluations'}
                  {r1Summary.submittedRecords.length > 1
                    ? ` ((${r1Summary.submittedRecords
                        .map((r) => formatScore(r.total))
                        .join(' + ')}) / ${r1Summary.submittedRecords.length})`
                    : ''}
                  .
                  {unevaluatedJudges.length > 0
                    ? ` Not evaluated by: ${unevaluatedJudges
                        .map((j) => j.shortName)
                        .join(', ')}.`
                    : ''}
                </p>
              </>
            ) : (
              <p className="text-[13px] text-text-secondary">
                Awaiting at least 1 submitted judge evaluation to finalize the
                averaged score.
                {unevaluatedJudges.length > 0
                  ? ` Active judges not yet submitted: ${unevaluatedJudges
                      .map((j) => j.shortName)
                      .join(', ')}.`
                  : ''}
              </p>
            )}
          </div>

          <div className="text-right">
            <p className="text-[11.5px] font-medium text-text-secondary">
              Official Averaged Score
            </p>
            <p className="text-[32px] lg:text-[36px] leading-tight font-semibold text-on-surface tabular-nums">
              {r1Summary.officialScore === null
                ? 'Pending'
                : formatScore(r1Summary.officialScore)}{' '}
              {r1Summary.officialScore !== null && (
                <span className="text-[16px] text-text-secondary font-normal">
                  / 50
                </span>
              )}
            </p>
          </div>
        </section>
      </main>
    );
  }

  // Judge Interactive Evaluation Form
  const totalScore = sumRound1(scores);
  const roundOpen = eventState.round1Status === 'in_progress';
  const isSubmitted = ownEval?.status === 'Submitted';
  const isLocked = !roundOpen || isSubmitted;
  const otherLivePresences = livePresencesForTeam.filter(
    (l) => l.judgeId !== matchedJudge?.id
  );
  const peerRecords = r1Summary.judgeRecords.filter(
    (r) => r.judgeId !== matchedJudge?.id
  );

  const handleScoreChange = (key: keyof Round1Scores, raw: string, max: number) => {
    const parsed = raw === '' ? 0 : parseFloat(raw);
    const clamped = clampScore(parsed, max);
    setScores((prev) => ({ ...prev, [key]: clamped }));
  };

  const stepScore = (key: keyof Round1Scores, delta: number, max: number) => {
    setScores((prev) => ({
      ...prev,
      [key]: clampScore(prev[key] + delta, max),
    }));
  };

  return (
    <>
      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-9 max-w-4xl w-full flex flex-col gap-5">
        {!roundOpen && (
          <section className="apple-card rounded-[16px] p-4 border border-warning/30 flex items-center gap-3 text-[13.5px] text-warning">
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              {eventState.round1Status === 'completed'
                ? 'Round 1 has been completed and locked by the Admin. Your marks and remarks are preserved read-only.'
                : 'Round 1 has not started yet. Editing will unlock once the Admin starts Round 1.'}
            </span>
          </section>
        )}

        {/* Team Identity Card */}
        <section
          className="apple-card rounded-[20px] p-5 lg:p-6 flex flex-col gap-3"
          style={{
            backgroundImage:
              'radial-gradient(circle at 0% 0%, rgba(10, 132, 255, 0.12), transparent 55%)',
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[13px] font-medium text-[#64D2FF]">
                  {team.id}
                </span>
                <span className="font-mono text-[12px] font-medium text-text-secondary bg-white/[0.06] px-2 py-0.5 rounded-[6px] border border-white/[0.08]">
                  {team.problemCode || 'No Chit'}
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-[12px] font-semibold ${
                    isSubmitted
                      ? 'text-success'
                      : ownEval?.status === 'Draft'
                      ? 'text-[#64D2FF]'
                      : 'text-warning'
                  }`}
                >
                  {isLocked ? <Lock className="w-3 h-3" /> : null}
                  {ownEval?.status ?? 'Pending'}
                </span>
              </div>
              <h1 className="text-[24px] lg:text-[28px] leading-[30px] lg:leading-[34px] tracking-[-0.02em] font-semibold text-on-surface mt-1.5">
                {team.name}
              </h1>
              {team.collegeName && (
                <p className="text-[13.5px] font-medium text-[#98989D] mt-0.5">
                  {team.collegeName}
                  {team.departmentName ? ` · ${team.departmentName}` : ''}
                </p>
              )}
              <p className="text-[14px] text-text-secondary mt-1">
                Members: {team.members.join(', ')}
              </p>
              {problem && (
                <p className="text-[13px] text-text-secondary mt-2">
                  <span className="text-on-surface font-medium">{problem.code}:</span>{' '}
                  {problem.title} — {problem.description}
                </p>
              )}
            </div>

            <div className="flex flex-col sm:items-end gap-2.5">
              <div className="sm:text-right">
                <p className="text-[12px] font-medium text-text-secondary">
                  Open Multi-Judge Pool
                </p>
                <p className="text-[14px] text-on-surface mt-0.5">
                  Evaluator: {matchedJudge?.name}
                </p>
              </div>
              <div className="inline-flex items-center bg-white/[0.06] border border-white/[0.08] rounded-[10px] p-0.5 self-start sm:self-end">
                <button
                  type="button"
                  disabled={!prevTeam}
                  onClick={() => prevTeam && navigate('evaluate-r1', prevTeam.id)}
                  className="inline-flex items-center gap-1 min-h-9 px-3 py-1 rounded-[8px] text-text-secondary hover:text-on-surface disabled:opacity-35 text-[12px] font-medium whitespace-nowrap"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>{prevTeam ? prevTeam.id : 'Prev'}</span>
                </button>
                <span className="w-px h-4 bg-white/[0.1]" />
                <button
                  type="button"
                  disabled={!nextTeam}
                  onClick={() => nextTeam && navigate('evaluate-r1', nextTeam.id)}
                  className="inline-flex items-center gap-1 min-h-9 px-3 py-1 rounded-[8px] text-text-secondary hover:text-on-surface disabled:opacity-35 text-[12px] font-medium whitespace-nowrap"
                >
                  <span>{nextTeam ? nextTeam.id : 'Next'}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Live Judge Collision Banner */}
        {otherLivePresences.length > 0 && (
          <section className="apple-card rounded-[16px] p-4 border border-warning/40 bg-warning/10 flex items-start gap-3 text-[13.5px] text-warning">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex flex-col gap-0.5">
              <p className="font-semibold flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                Live Judge Collision Notice
              </p>
              <p className="text-[13px] text-on-surface/90">
                {otherLivePresences.map((p) => p.shortName).join(' & ')}{' '}
                {otherLivePresences.length === 1 ? 'is' : 'are'} currently
                evaluating {team.id} right now. You can still submit your own
                independent evaluation below — scores are averaged automatically.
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
                    getJudgeDisplayShortName(r.judgeId, judges, r.judgeShortName)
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
                  {rec.recommendation ? ` (${rec.recommendation})` : ''}
                </span>
              ))}
            </div>
            <p className="text-[12px] text-text-secondary">
              You can add your own independent marks below on top of existing
              evaluations; all submitted judge marks for this team are averaged.
            </p>
          </section>
        )}

        {/* Evaluation Criteria */}
        <section className="apple-card rounded-[20px] p-5 lg:p-6 flex flex-col gap-4">
          <header className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
            <h2 className="text-[18px] lg:text-[20px] tracking-[-0.015em] font-semibold text-on-surface">
              Evaluation Criteria
            </h2>
            {isSubmitted && roundOpen && matchedJudge ? (
              <button
                type="button"
                onClick={() => reopenOwnRound1Evaluation(team.id, matchedJudge.id)}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0A84FF] hover:opacity-80"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Unlock to Edit</span>
              </button>
            ) : (
              <span className="text-[12px] font-medium text-text-secondary">
                0.5-pt precision
              </span>
            )}
          </header>

          <div className="divide-y divide-white/[0.08]">
            {ROUND_1_CRITERIA.map((criterion) => {
              const val = scores[criterion.key as keyof Round1Scores];
              const pct = Math.min(100, Math.max(0, (val / criterion.max) * 100));

              return (
                <div key={criterion.key} className="py-4 flex flex-col gap-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <label
                        htmlFor={`r1-${criterion.key}`}
                        className="text-[15.5px] lg:text-[16.5px] font-medium text-on-surface tracking-[-0.01em]"
                      >
                        {criterion.label}
                      </label>
                      <p className="text-[12px] font-medium text-text-secondary mt-0.5 tabular-nums">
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
                              criterion.key as keyof Round1Scores,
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
                          id={`r1-${criterion.key}`}
                          type="number"
                          min={0}
                          max={criterion.max}
                          step={0.5}
                          disabled={isLocked}
                          value={val}
                          onChange={(e) =>
                            handleScoreChange(
                              criterion.key as keyof Round1Scores,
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
                              criterion.key as keyof Round1Scores,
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
                      <span className="text-[13.5px] font-medium text-text-secondary tabular-nums w-10">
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
                        criterion.key as keyof Round1Scores,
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
          </div>

          {/* Judge Recommendation */}
          <div className="pt-2 flex flex-col gap-2">
            <span className="text-[12px] font-medium text-text-secondary">
              Shortlisting Recommendation
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {RECOMMENDATIONS.map((opt) => {
                const active = recommendation === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={isLocked}
                    onClick={() => setRecommendation(opt)}
                    className={`min-h-10 px-3 rounded-[10px] border text-[13px] font-medium whitespace-nowrap transition-all disabled:opacity-60 ${
                      active
                        ? opt === 'Shortlist'
                          ? 'bg-success/20 border-success/50 text-success'
                          : opt === 'Hold'
                          ? 'bg-warning/20 border-warning/50 text-warning'
                          : 'bg-danger/20 border-danger/50 text-danger'
                        : 'bg-white/[0.05] border-white/[0.08] text-text-secondary hover:text-on-surface'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Remarks */}
          <div className="pt-2 flex flex-col gap-1.5">
            <label
              htmlFor="r1-remarks"
              className="text-[12px] font-medium text-text-secondary"
            >
              Remarks
            </label>
            <textarea
              id="r1-remarks"
              rows={3}
              disabled={isLocked}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Add concise judge notes on architecture, edge-case handling, or presentation..."
              className="w-full p-3 rounded-[12px] bg-white/[0.06] text-on-surface border border-white/[0.09] text-[14px] placeholder:text-[#8E8E93] focus:border-[#0A84FF] focus:outline-none disabled:opacity-60"
            />
          </div>
        </section>

        {/* Desktop Total & Actions */}
        <section className="hidden lg:flex apple-card rounded-[20px] p-6 items-center justify-between gap-4">
          <div>
            <p className="text-[12px] font-medium text-text-secondary">
              Your Round 1 Score
            </p>
            <p className="text-[34px] leading-[40px] tracking-[-0.025em] font-semibold text-on-surface tabular-nums">
              {formatScore(totalScore)}{' '}
              <span className="text-[19px] text-text-secondary font-normal">
                / 50
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={isLocked || saving || !matchedJudge}
              onClick={async () => {
                if (!matchedJudge) return;
                setSaving(true);
                try {
                  await saveRound1Draft(
                    team.id,
                    matchedJudge.id,
                    scores,
                    recommendation,
                    remarks
                  );
                } finally {
                  setSaving(false);
                }
              }}
              className="apple-btn-secondary inline-flex items-center justify-center min-h-10 px-4 py-2 rounded-[11px] text-[14px] font-medium disabled:opacity-45"
            >
              Save Draft
            </button>
            <button
              type="button"
              disabled={!roundOpen || isSubmitted || !matchedJudge}
              onClick={() => setModalOpen(true)}
              className="apple-btn-primary inline-flex items-center justify-center min-h-10 px-5 py-2 rounded-[11px] text-[14px] font-semibold disabled:opacity-45"
            >
              {isSubmitted ? 'Submitted' : 'Submit Evaluation'}
            </button>
          </div>
        </section>
      </main>

      {/* Mobile Bottom Footer */}
      <footer className="lg:hidden fixed bottom-0 inset-x-0 z-20 apple-chrome-bar border-t border-white/[0.08] px-4 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] flex items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-medium text-text-secondary">Total</p>
          <p className="text-[18px] font-semibold text-on-surface tabular-nums leading-tight">
            {formatScore(totalScore)} / 50
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isLocked || saving || !matchedJudge}
            onClick={() =>
              matchedJudge &&
              saveRound1Draft(
                team.id,
                matchedJudge.id,
                scores,
                recommendation,
                remarks
              )
            }
            className="apple-btn-secondary min-h-10 px-3.5 rounded-[11px] text-[13px] font-medium whitespace-nowrap disabled:opacity-45"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={!roundOpen || isSubmitted || !matchedJudge}
            onClick={() => setModalOpen(true)}
            className="apple-btn-primary min-h-10 px-4 rounded-[11px] text-[13px] font-semibold whitespace-nowrap disabled:opacity-45"
          >
            Submit
          </button>
        </div>
      </footer>

      {/* Confirm Submission Dialog */}
      <AppleModal
        open={Boolean(modalOpen && matchedJudge)}
        onClose={() => setModalOpen(false)}
        labelledBy="r1-submit-modal-title"
        maxWidthClass="max-w-md"
      >
        <h2
          id="r1-submit-modal-title"
          className="text-[19px] font-semibold text-on-surface"
        >
          Submit Round 1 Evaluation?
        </h2>
        <p className="text-[14px] leading-5 text-text-secondary">
          Submitting{' '}
          <span className="text-on-surface font-semibold tabular-nums">
            {formatScore(totalScore)} / 50
          </span>{' '}
          ({recommendation || 'No recommendation'}) for{' '}
          <span className="text-on-surface font-semibold">
            {team.id} — {team.name}
          </span>
          . Your evaluation is saved independently and averaged with any other judges for Admin shortlisting review.
        </p>
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            className="apple-btn-secondary min-h-10 px-4 rounded-[11px] text-[14px] font-medium"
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
                await submitRound1Evaluation(
                  team.id,
                  matchedJudge.id,
                  scores,
                  recommendation,
                  remarks
                );
                setModalOpen(false);
                navigate('overview');
              } finally {
                setSaving(false);
              }
            }}
            className="apple-btn-primary min-h-10 px-4 rounded-[11px] text-[14px] font-semibold"
          >
            Confirm Submission
          </button>
        </div>
      </AppleModal>
    </>
  );
}
