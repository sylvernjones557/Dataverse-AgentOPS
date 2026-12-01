import { useEffect, useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useEvaluation } from '../context/EvaluationContext';
import { ROUND_2_CRITERIA, Round2Scores } from '../types/evaluation';
import {
  clampScore,
  formatScore,
  sortTeamsByRound1,
  sumRound1,
  sumRound2,
} from '../utils/scoring';

export function Round2AgentXecView() {
  const {
    state,
    selectedAgentXecTeamId,
    setSelectedAgentXecTeamId,
    navigate,
    saveRound2Draft,
    submitRound2Evaluation,
  } = useEvaluation();

  const shortlistedTeams = useMemo(
    () => sortTeamsByRound1(state.teams.filter((t) => t.shortlisted)),
    [state.teams]
  );

  const selectedTeam =
    shortlistedTeams.find((t) => t.id === selectedAgentXecTeamId) ??
    shortlistedTeams[0];

  const [scores, setScores] = useState<Round2Scores>(
    selectedTeam?.round2Scores ?? {
      implementation: 0,
      orchestration: 0,
      effectiveness: 0,
      execution: 0,
      demo: 0,
      innovation: 0,
    }
  );
  const [remarks, setRemarks] = useState<string>(
    selectedTeam?.round2Remarks ?? ''
  );

  useEffect(() => {
    if (selectedTeam) {
      setScores(selectedTeam.round2Scores);
      setRemarks(selectedTeam.round2Remarks);
    }
  }, [selectedTeam?.id, selectedTeam?.round2Scores, selectedTeam?.round2Remarks]);

  if (!selectedTeam) {
    return (
      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-8 max-w-4xl w-full flex flex-col gap-4">
        <section className="apple-card rounded-[20px] p-8 flex flex-col items-center text-center gap-3">
          <h1 className="text-[22px] font-semibold text-on-surface">
            No Shortlisted Teams Selected
          </h1>
          <p className="text-[14px] text-text-secondary max-w-md">
            Select and confirm shortlisted teams from Round 1 Results before scoring Round 2 AGENTXEC.
          </p>
          <button
            type="button"
            onClick={() => navigate('shortlisting')}
            className="apple-btn-primary mt-2 min-h-10 px-4 rounded-[11px] text-[14px] font-semibold"
          >
            Go to Shortlisting
          </button>
        </section>
      </main>
    );
  }

  const r1Score = sumRound1(selectedTeam.round1Scores);
  const r2Score = sumRound2(scores);
  const combinedScore = Math.round((r1Score + r2Score) * 10) / 10;

  const handleScoreChange = (key: keyof Round2Scores, raw: string, max: number) => {
    const parsed = raw === '' ? 0 : parseFloat(raw);
    const clamped = clampScore(parsed, max);
    setScores((prev) => ({ ...prev, [key]: clamped }));
  };

  const stepScore = (key: keyof Round2Scores, delta: number, max: number) => {
    setScores((prev) => ({
      ...prev,
      [key]: clampScore(prev[key] + delta, max),
    }));
  };

  return (
    <>
      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-9 max-w-6xl w-full grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Shortlisted Teams Source List */}
        <section className="apple-card rounded-[20px] overflow-hidden">
          <header className="px-4 py-4 border-b border-white/[0.08] flex items-center justify-between">
            <div>
              <h1 className="text-[19px] tracking-[-0.015em] font-semibold text-on-surface">
                Round 2 · AGENTXEC
              </h1>
              <p className="text-[12px] font-medium text-text-secondary mt-0.5">
                {shortlistedTeams.length} shortlisted teams
              </p>
            </div>
          </header>

          {/* Mobile horizontal team switcher */}
          <div className="lg:hidden p-3 flex gap-2 overflow-x-auto border-b border-white/[0.08]">
            {shortlistedTeams.map((team) => {
              const active = team.id === selectedTeam.id;
              return (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => setSelectedAgentXecTeamId(team.id)}
                  className={`shrink-0 px-3 py-2 rounded-[11px] text-left border transition-all ${
                    active
                      ? 'bg-white/[0.12] border-[#0A84FF]/50 text-on-surface'
                      : 'bg-white/[0.05] border-white/[0.08] text-text-secondary'
                  }`}
                >
                  <p className="font-mono text-[11px] font-medium text-[#0A84FF]">
                    {team.id}
                  </p>
                  <p className="text-[13px] font-medium text-on-surface whitespace-nowrap">
                    {team.name}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Desktop vertical team list */}
          <div className="hidden lg:block divide-y divide-white/[0.07]">
            {shortlistedTeams.map((team) => {
              const isSelected = team.id === selectedTeam.id;
              const teamR1 = sumRound1(team.round1Scores);
              const teamR2 = sumRound2(team.round2Scores);
              const teamCombined = Math.round((teamR1 + teamR2) * 10) / 10;
              const isPending = team.round2Status === 'Pending';

              return (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => setSelectedAgentXecTeamId(team.id)}
                  className={`w-full text-left px-4 py-3.5 flex items-center justify-between gap-2 transition-colors duration-150 ${
                    isSelected
                      ? 'bg-white/[0.09]'
                      : 'hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="min-w-0">
                    <p
                      className={`font-mono text-[12.5px] font-medium ${
                        isSelected ? 'text-[#64D2FF]' : 'text-[#0A84FF]'
                      }`}
                    >
                      {team.id} · {team.problemCode}
                    </p>
                    <p className="text-[16px] font-medium text-on-surface truncate tracking-[-0.01em]">
                      {team.name}
                    </p>
                    <p
                      className={`text-[11.5px] font-medium mt-0.5 tabular-nums ${
                        team.round2Status === 'Evaluated'
                          ? 'text-success'
                          : team.round2Status === 'Draft'
                          ? 'text-[#0A84FF]'
                          : 'text-warning'
                      }`}
                    >
                      {team.round2Status === 'Evaluated'
                        ? 'Submitted'
                        : team.round2Status}{' '}
                      · R1: {formatScore(teamR1)} / 50
                    </p>
                  </div>
                  <span
                    className={`text-[16px] font-semibold tabular-nums shrink-0 ${
                      isPending ? 'text-text-secondary' : 'text-on-surface'
                    }`}
                  >
                    {isPending ? '—' : formatScore(teamCombined)} / 100
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Round 2 Evaluation Form */}
        <section className="lg:col-span-2 flex flex-col gap-4">
          {/* Combined Score Header */}
          <div
            className="apple-card rounded-[20px] p-5 lg:p-6 flex flex-wrap items-center justify-between gap-4"
            style={{
              backgroundImage:
                'radial-gradient(circle at 100% 0%, rgba(10, 132, 255, 0.10), transparent 60%)',
            }}
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[13px] font-medium text-[#0A84FF]">
                  {selectedTeam.id}
                </span>
                <span className="font-mono text-[12px] font-medium text-text-secondary bg-white/[0.06] px-2 py-0.5 rounded-[6px] border border-white/[0.08]">
                  {selectedTeam.problemCode}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                    selectedTeam.round2Status === 'Evaluated'
                      ? 'bg-success/15 text-success'
                      : selectedTeam.round2Status === 'Draft'
                      ? 'bg-[#0A84FF]/15 text-[#64D2FF]'
                      : 'bg-warning/15 text-warning'
                  }`}
                >
                  {selectedTeam.round2Status === 'Evaluated'
                    ? 'Project Submitted'
                    : selectedTeam.round2Status}
                </span>
              </div>
              <h2 className="text-[24px] lg:text-[28px] leading-[30px] lg:leading-[34px] tracking-[-0.02em] font-semibold text-on-surface mt-1.5">
                {selectedTeam.name}
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-4 sm:gap-6 w-full sm:w-auto pt-3 sm:pt-0 border-t sm:border-t-0 border-white/[0.08]">
              <div>
                <p className="text-[11px] font-medium text-text-secondary">
                  Round 1 (Preserved)
                </p>
                <p className="text-[17px] lg:text-[20px] font-semibold text-on-surface tabular-nums">
                  {formatScore(r1Score)} / 50
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-text-secondary">
                  Round 2
                </p>
                <p className="text-[17px] lg:text-[20px] font-semibold text-[#0A84FF] tabular-nums">
                  {formatScore(r2Score)} / 50
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-text-secondary">
                  Combined
                </p>
                <p className="text-[17px] lg:text-[28px] font-semibold text-on-surface tabular-nums tracking-[-0.02em]">
                  {formatScore(combinedScore)} / 100
                </p>
              </div>
            </div>
          </div>

          {/* 6 Criteria with Tactile Sliders + Apple Steppers */}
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
                          disabled={val <= 0}
                          onClick={() =>
                            stepScore(
                              criterion.key as keyof Round2Scores,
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
                          id={`r2-${criterion.key}`}
                          type="number"
                          min={0}
                          max={criterion.max}
                          step={0.5}
                          value={val}
                          onChange={(e) =>
                            handleScoreChange(
                              criterion.key as keyof Round2Scores,
                              e.target.value,
                              criterion.max
                            )
                          }
                          inputMode="decimal"
                          className="no-spinner w-14 h-9 px-1 bg-transparent text-on-surface text-[15px] font-semibold text-center tabular-nums focus:outline-none border-x border-white/[0.08]"
                        />
                        <button
                          type="button"
                          disabled={val >= criterion.max}
                          onClick={() =>
                            stepScore(
                              criterion.key as keyof Round2Scores,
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

                  <input
                    type="range"
                    min={0}
                    max={criterion.max}
                    step={0.5}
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

            {/* Remarks */}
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
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Optional remarks saved with Round 2 evaluation..."
                className="w-full p-3 rounded-[12px] bg-white/[0.06] text-on-surface border border-white/[0.09] text-[14px] placeholder:text-[#8E8E93] focus:border-[#0A84FF] focus:ring-2 focus:ring-[#0A84FF]/30 focus:outline-none transition-all"
              />
            </div>

            {/* Desktop Footer Actions */}
            <div className="hidden lg:flex pt-4 flex-wrap items-center justify-between gap-4">
              <span className="text-[12px] font-medium text-text-secondary">
                Optional remarks saved with evaluation
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => saveRound2Draft(selectedTeam.id, scores, remarks)}
                  className="apple-btn-secondary min-h-10 px-4 rounded-[11px] text-[14px] font-medium"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  onClick={() =>
                    submitRound2Evaluation(selectedTeam.id, scores, remarks)
                  }
                  className="apple-btn-primary min-h-10 px-5 rounded-[11px] text-[14px] font-semibold"
                >
                  Submit Round 2
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Mobile Frosted Bottom Action Area */}
      <footer className="lg:hidden fixed bottom-0 inset-x-0 z-20 bg-[#1C1C1E]/85 backdrop-blur-2xl backdrop-saturate-180 border-t border-white/[0.08] px-4 py-3 flex items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-medium text-text-secondary">Combined</p>
          <p className="text-[20px] font-semibold text-on-surface tabular-nums">
            {formatScore(combinedScore)} / 100
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => saveRound2Draft(selectedTeam.id, scores, remarks)}
            className="apple-btn-secondary min-h-11 px-4 rounded-[11px] text-[13px] font-medium"
          >
            Save Draft
          </button>
          <button
            type="button"
            onClick={() => submitRound2Evaluation(selectedTeam.id, scores, remarks)}
            className="apple-btn-primary min-h-11 px-4 rounded-[11px] text-[13px] font-semibold"
          >
            Submit
          </button>
        </div>
      </footer>
    </>
  );
}
