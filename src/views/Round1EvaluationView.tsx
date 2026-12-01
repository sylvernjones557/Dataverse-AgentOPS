import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Lock, Minus, Plus, Unlock } from 'lucide-react';
import { useEvaluation } from '../context/EvaluationContext';
import { ROUND_1_CRITERIA, Round1Scores } from '../types/evaluation';
import { clampScore, formatScore, sumRound1 } from '../utils/scoring';

export function Round1EvaluationView() {
  const {
    state,
    selectedTeamId,
    navigate,
    saveRound1Draft,
    submitRound1Evaluation,
    reopenRound1Evaluation,
  } = useEvaluation();

  const teamIndex = state.teams.findIndex((t) => t.id === selectedTeamId);
  const team = state.teams[teamIndex >= 0 ? teamIndex : 0];
  const partition = state.partitions.find((p) => p.id === team.partitionId);
  const judge = state.judges.find((j) => j.id === partition?.judgeId);

  const [scores, setScores] = useState<Round1Scores>(team.round1Scores);
  const [remarks, setRemarks] = useState<string>(team.round1Remarks);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    setScores(team.round1Scores);
    setRemarks(team.round1Remarks);
    setModalOpen(false);
  }, [team.id, team.round1Scores, team.round1Remarks]);

  const totalScore = sumRound1(scores);
  const isLocked = team.round1Status === 'Evaluated';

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

  const prevTeam = teamIndex > 0 ? state.teams[teamIndex - 1] : null;
  const nextTeam =
    teamIndex >= 0 && teamIndex < state.teams.length - 1
      ? state.teams[teamIndex + 1]
      : null;

  return (
    <>
      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-9 max-w-4xl w-full flex flex-col gap-5">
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
                  {team.problemCode}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                    isLocked
                      ? 'bg-success/15 text-success'
                      : team.round1Status === 'Draft'
                      ? 'bg-[#0A84FF]/15 text-[#64D2FF]'
                      : 'bg-warning/15 text-warning'
                  }`}
                >
                  {isLocked ? <Lock className="w-3 h-3" /> : null}
                  {team.round1Status}
                </span>
              </div>
              <h1 className="text-[24px] lg:text-[28px] leading-[30px] lg:leading-[34px] tracking-[-0.02em] font-semibold text-on-surface mt-1.5">
                {team.name}
              </h1>
              <p className="text-[14px] text-text-secondary mt-1">
                Members: {team.members.join(', ')}
              </p>
            </div>

            <div className="flex flex-col sm:items-end gap-2.5">
              <div className="sm:text-right">
                <p className="text-[12px] font-medium text-text-secondary">
                  {partition?.name ?? 'Partition 1'}
                </p>
                <p className="text-[14px] text-on-surface mt-0.5">
                  Judge: {judge?.name ?? 'Unassigned'}
                </p>
              </div>
              <div className="inline-flex items-center bg-white/[0.06] border border-white/[0.08] rounded-[9px] p-0.5">
                <button
                  type="button"
                  disabled={!prevTeam}
                  onClick={() => prevTeam && navigate('evaluate-r1', prevTeam.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] text-text-secondary hover:text-on-surface hover:bg-white/[0.06] disabled:opacity-35 disabled:pointer-events-none text-[12px] font-medium transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>{prevTeam ? prevTeam.id : 'Prev'}</span>
                </button>
                <span className="w-px h-4 bg-white/[0.1]" aria-hidden="true" />
                <button
                  type="button"
                  disabled={!nextTeam}
                  onClick={() => nextTeam && navigate('evaluate-r1', nextTeam.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] text-text-secondary hover:text-on-surface hover:bg-white/[0.06] disabled:opacity-35 disabled:pointer-events-none text-[12px] font-medium transition-colors"
                >
                  <span>{nextTeam ? nextTeam.id : 'Next'}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Evaluation Criteria — Apple Grouped Inset Sheet */}
        <section className="apple-card rounded-[20px] p-5 lg:p-6 flex flex-col gap-4">
          <header className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
            <h2 className="text-[18px] lg:text-[20px] tracking-[-0.015em] font-semibold text-on-surface">
              Evaluation Criteria
            </h2>
            {isLocked ? (
              <button
                type="button"
                onClick={() => reopenRound1Evaluation(team.id)}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0A84FF] hover:opacity-80 transition-opacity"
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

                    {/* Apple Stepper + Direct Numeric Input */}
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
                          className="w-9 h-9 flex items-center justify-center text-text-secondary hover:text-on-surface hover:bg-white/[0.08] disabled:opacity-35 disabled:pointer-events-none transition-colors"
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
                          className="w-9 h-9 flex items-center justify-center text-text-secondary hover:text-on-surface hover:bg-white/[0.08] disabled:opacity-35 disabled:pointer-events-none transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="text-[13.5px] font-medium text-text-secondary tabular-nums w-10">
                        / {criterion.max}
                      </span>
                    </div>
                  </div>

                  {/* Tactile Apple Slider */}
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

          {/* Remarks */}
          <div className="pt-2 flex flex-col gap-1.5">
            <label
              htmlFor="r1-remarks"
              className="text-[12px] font-medium text-text-secondary"
            >
              Optional Remarks
            </label>
            <textarea
              id="r1-remarks"
              rows={3}
              disabled={isLocked}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Add concise judge notes on architecture, edge-case handling, or presentation..."
              className="w-full p-3 rounded-[12px] bg-white/[0.06] text-on-surface border border-white/[0.09] text-[14px] placeholder:text-[#8E8E93] focus:border-[#0A84FF] focus:ring-2 focus:ring-[#0A84FF]/30 focus:outline-none disabled:opacity-60 transition-all"
            />
          </div>
        </section>

        {/* Desktop Total & Actions */}
        <section className="hidden lg:flex apple-card rounded-[20px] p-6 items-center justify-between gap-4">
          <div>
            <p className="text-[12px] font-medium text-text-secondary">
              Calculated Round 1 Score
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
              disabled={isLocked}
              onClick={() => saveRound1Draft(team.id, scores, remarks)}
              className="apple-btn-secondary inline-flex items-center justify-center min-h-10 px-4 py-2 rounded-[11px] text-[14px] font-medium disabled:opacity-45 disabled:pointer-events-none"
            >
              Save Draft
            </button>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="apple-btn-primary inline-flex items-center justify-center min-h-10 px-5 py-2 rounded-[11px] text-[14px] font-semibold"
            >
              {isLocked ? 'Update Submission' : 'Submit Evaluation'}
            </button>
          </div>
        </section>
      </main>

      {/* Mobile Frosted Bottom Action Area */}
      <footer className="lg:hidden fixed bottom-0 inset-x-0 z-20 bg-[#1C1C1E]/85 backdrop-blur-2xl backdrop-saturate-180 border-t border-white/[0.08] px-4 py-3 flex items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-medium text-text-secondary">Total</p>
          <p className="text-[20px] font-semibold text-on-surface tabular-nums">
            {formatScore(totalScore)} / 50
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isLocked}
            onClick={() => saveRound1Draft(team.id, scores, remarks)}
            className="apple-btn-secondary min-h-11 px-4 rounded-[11px] text-[13px] font-medium disabled:opacity-45"
          >
            Save Draft
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="apple-btn-primary min-h-11 px-4 rounded-[11px] text-[13px] font-semibold"
          >
            Submit
          </button>
        </div>
      </footer>

      {/* Apple Frosted Alert Dialog */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/65 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="r1-modal-title"
        >
          <div className="bg-[#1C1C1E]/95 backdrop-blur-2xl border border-white/[0.12] rounded-[22px] p-6 max-w-md w-full flex flex-col gap-4 shadow-[0_24px_64px_rgba(0,0,0,0.75)]">
            <h2
              id="r1-modal-title"
              className="text-[19px] font-semibold text-on-surface tracking-[-0.015em]"
            >
              Submit Round 1 Evaluation?
            </h2>
            <p className="text-[14px] leading-5 text-text-secondary">
              You are submitting{' '}
              <span className="text-on-surface font-semibold tabular-nums">
                {formatScore(totalScore)} / 50
              </span>{' '}
              for{' '}
              <span className="text-on-surface font-semibold">
                {team.id} — {team.name}
              </span>
              . Submitted scores are locked for shortlisting review.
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
                onClick={() => {
                  submitRound1Evaluation(team.id, scores, remarks);
                  setModalOpen(false);
                }}
                className="apple-btn-primary min-h-10 px-4 rounded-[11px] text-[14px] font-semibold"
              >
                Confirm Submission
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
