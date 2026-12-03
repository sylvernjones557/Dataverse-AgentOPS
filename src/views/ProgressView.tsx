import { isTeamEligible } from '../utils/teamEligibility';
import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, FileSpreadsheet, FileText, Lock, Radio } from 'lucide-react';
import { useEvaluation } from '../context/EvaluationContext';
import {
  compareTeamIds,
  formatPercent,
  getJudgeDisplayShortName,
  isPresenceLive,
  validateRound1Completion,
  validateRound2Completion,
} from '../utils/scoring';
import {
  buildCompleteEventArchive,
  buildRound1MasterReport,
} from '../utils/reportExports';

export function ProgressView() {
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
    navigate,
  } = useEvaluation();

  const isAdmin = activeWorkspaceRole === 'admin';
  const [selectedRound, setSelectedRound] = useState<'round1' | 'round2'>(() =>
    eventState.round2Status !== 'not_started' ? 'round2' : 'round1'
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const isRound2JudgeOpen =
    eventState.round2Status === 'in_progress' ||
    (eventState.shortlistConfirmed && eventState.round2Status !== 'completed');

  const activeRound: 'round1' | 'round2' = isAdmin
    ? selectedRound
    : isRound2JudgeOpen
    ? 'round2'
    : 'round1';

  const poolTeams = useMemo(
    () =>
      teams
        .filter((t) =>
          activeRound === 'round2'
            ? t.shortlisted && isTeamEligible(t)
            : isTeamEligible(t)
        )
        .sort((a, b) => compareTeamIds(a.id, b.id)),
    [teams, activeRound]
  );

  const visibleJudges = useMemo(
    () => (isAdmin ? activeJudges : matchedJudge ? [matchedJudge] : []),
    [isAdmin, activeJudges, matchedJudge]
  );

  const livePresences = useMemo(() => {
    const activeIds = new Set(activeJudges.map((j) => j.id));
    return judgePresence.filter(
      (p) =>
        activeIds.has(p.judgeId) &&
        p.round === activeRound &&
        Boolean(p.activeTeamId) &&
        isPresenceLive(p, nowMs)
    );
  }, [judgePresence, activeJudges, activeRound, nowMs]);

  const liveCollisions = useMemo(() => {
    const byTeam = new Map<string, string[]>();
    for (const p of livePresences) {
      if (!p.activeTeamId) continue;
      const list = byTeam.get(p.activeTeamId) ?? [];
      list.push(getJudgeDisplayShortName(p.judgeId, judges, p.shortName));
      byTeam.set(p.activeTeamId, list);
    }
    return Array.from(byTeam.entries())
      .filter(([, names]) => names.length >= 2)
      .map(([teamId, judgeNames]) => ({
        teamId,
        teamName: poolTeams.find((t) => t.id === teamId)?.name ?? teamId,
        judgeNames,
      }));
  }, [livePresences, judges, poolTeams]);

  const rows = useMemo(() => {
    return visibleJudges.map((judge, idx) => {
      const completed = poolTeams.filter((t) =>
        evaluations.some(
          (e) =>
            e.round === activeRound &&
            e.teamId === t.id &&
            e.judgeId === judge.id &&
            e.status === 'Submitted'
        )
      );
      const drafts = poolTeams.filter((t) =>
        evaluations.some(
          (e) =>
            e.round === activeRound &&
            e.teamId === t.id &&
            e.judgeId === judge.id &&
            e.status === 'Draft'
        )
      );
      const pending = poolTeams.filter(
        (t) => !completed.some((c) => c.id === t.id)
      );
      const pct =
        poolTeams.length > 0 ? (completed.length / poolTeams.length) * 100 : 0;
      const liveItem = livePresences.find((p) => p.judgeId === judge.id);
      const liveTeamId = liveItem?.activeTeamId ?? null;
      const isColliding = liveTeamId
        ? liveCollisions.some((c) => c.teamId === liveTeamId)
        : false;

      return {
        key: judge.id,
        title: `${judge.name}`,
        subtitle: `${completed.length} submitted${drafts.length > 0 ? `, ${drafts.length} draft` : ''} · ${poolTeams.length} ${
          activeRound === 'round2' ? 'shortlisted' : 'eligible'
        }`,
        shortTitle: judge.shortName,
        index: idx + 1,
        teams: poolTeams,
        completed,
        pending,
        pct,
        liveTeamId,
        isColliding,
      };
    });
  }, [
    visibleJudges,
    poolTeams,
    evaluations,
    activeRound,
    livePresences,
    liveCollisions,
  ]);

  const [selectedKey, setSelectedKey] = useState<string>(rows[0]?.key ?? '');
  const activeDetail = rows.find((r) => r.key === selectedKey) ?? rows[0];

  const totals = useMemo(() => {
    if (!isAdmin && matchedJudge) {
      const total = poolTeams.length;
      const done = rows[0]?.completed.length ?? 0;
      return {
        expectedCount: total,
        submittedCount: done,
        pendingCount: Math.max(0, total - done),
        totalJudgeSubmissions: done,
        pct: total > 0 ? (done / total) * 100 : 0,
      };
    }
    const val =
      activeRound === 'round2'
        ? validateRound2Completion(teams, eventState, activeJudges, evaluations)
        : validateRound1Completion(poolTeams, activeJudges, evaluations);
    return {
      expectedCount: val.expectedCount,
      submittedCount: val.submittedCount,
      pendingCount: Math.max(0, val.expectedCount - val.submittedCount),
      totalJudgeSubmissions: val.totalJudgeSubmissions ?? 0,
      pct:
        val.expectedCount > 0
          ? (val.submittedCount / val.expectedCount) * 100
          : 0,
    };
  }, [
    isAdmin,
    matchedJudge,
    poolTeams,
    rows,
    activeRound,
    teams,
    eventState,
    activeJudges,
    evaluations,
  ]);

  // Judge lock guard: hide team rosters when neither round is actively in progress
  if (
    !isAdmin &&
    eventState.round1Status !== 'in_progress' &&
    !isRound2JudgeOpen
  ) {
    const r2Completed = eventState.round2Status === 'completed';
    const r1Completed = eventState.round1Status === 'completed';
    return (
      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-8 max-w-4xl w-full flex flex-col gap-4">
        <section className="apple-card rounded-[20px] p-8 text-center flex flex-col items-center gap-3">
          <div className="w-11 h-11 rounded-[12px] bg-white/[0.06] border border-white/[0.1] flex items-center justify-center">
            <Lock className="w-5 h-5 text-warning" />
          </div>
          <h1 className="text-[20px] font-semibold text-on-surface">
            {r2Completed
              ? 'Round 2 Completed & Locked'
              : r1Completed
              ? 'Round 1 Completed — Admin Shortlisting in Progress'
              : 'Awaiting Round Start'}
          </h1>
          <p className="text-[14px] text-text-secondary max-w-md">
            {r2Completed
              ? 'All evaluations have been locked by the Admin. Team lists are hidden in the Judge portal.'
              : r1Completed
              ? 'Round 1 is locked while Admin reviews evaluations and prepares the Round 2 shortlist. Teams will reappear once Round 2 starts.'
              : 'Team progress will appear here once Admin starts Round 1 or Round 2.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 mt-2">
            <button
              type="button"
              onClick={() => navigate('overview')}
              className="apple-btn-primary min-h-10 px-4 rounded-[11px] text-[13.5px] font-semibold whitespace-nowrap shrink-0"
            >
              Back to Overview
            </button>
            {r2Completed && publicConfig.finalResultsPublished && (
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

  const targetView = activeRound === 'round2' ? 'agentxec' : 'evaluate-r1';

  return (
    <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-9 max-w-6xl w-full flex flex-col gap-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[26px] lg:text-[32px] leading-[32px] lg:leading-[38px] tracking-[-0.025em] font-semibold text-on-surface">
            Evaluation Progress
          </h1>
          <p className="text-[14px] lg:text-[15px] text-text-secondary">
            Live {activeRound === 'round2' ? 'Round 2 · AGENTXEC' : 'Round 1 · THINK-2-FLOW'} multi-judge coverage, individual progress, and concurrent evaluation alerts.
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={teams.length === 0}
              onClick={() => {
                if (activeRound === 'round2') {
                  buildCompleteEventArchive({
                    teams,
                    activeJudges,
                    allJudges: judges,
                    evaluations,
                    eventState,
                  }).downloadExcel();
                } else {
                  buildRound1MasterReport({
                    teams,
                    activeJudges,
                    allJudges: judges,
                    evaluations,
                    eventState,
                  }).downloadExcel();
                }
              }}
              className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-3 rounded-[10px] text-[12.5px] font-medium whitespace-nowrap shrink-0 disabled:opacity-45"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-success" />
              <span>{activeRound === 'round2' ? 'Archive Excel' : 'R1 Excel'}</span>
            </button>
            <button
              type="button"
              disabled={teams.length === 0}
              onClick={() => {
                if (activeRound === 'round2') {
                  buildCompleteEventArchive({
                    teams,
                    activeJudges,
                    allJudges: judges,
                    evaluations,
                    eventState,
                  }).downloadPdf();
                } else {
                  buildRound1MasterReport({
                    teams,
                    activeJudges,
                    allJudges: judges,
                    evaluations,
                    eventState,
                  }).downloadPdf();
                }
              }}
              className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-3 rounded-[10px] text-[12.5px] font-medium whitespace-nowrap shrink-0 disabled:opacity-45"
            >
              <FileText className="w-3.5 h-3.5 text-[#64D2FF]" />
              <span>{activeRound === 'round2' ? 'Archive PDF' : 'R1 PDF'}</span>
            </button>

            <div
              role="tablist"
              aria-label="Select round progress"
              className="inline-flex items-center p-1 rounded-[12px] bg-white/[0.06] border border-white/[0.09]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeRound === 'round1'}
                onClick={() => setSelectedRound('round1')}
                className={`min-h-9 px-3.5 rounded-[9px] text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeRound === 'round1'
                    ? 'bg-[#0A84FF] text-white'
                    : 'text-text-secondary hover:text-on-surface'
                }`}
              >
                Round 1
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeRound === 'round2'}
                onClick={() => setSelectedRound('round2')}
                className={`min-h-9 px-3.5 rounded-[9px] text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeRound === 'round2'
                    ? 'bg-[#0A84FF] text-white'
                    : 'text-text-secondary hover:text-on-surface'
                }`}
              >
                Round 2
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Live Collision Alert Banner */}
      {isAdmin && liveCollisions.length > 0 && (
        <section className="apple-card rounded-[18px] p-4 border border-warning/40 bg-warning/10 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-[13.5px] font-semibold text-warning">
            <Radio className="w-4 h-4 shrink-0" />
            <span>
              Live {activeRound === 'round2' ? 'Round 2' : 'Round 1'} Judge
              Collision Alerts ({liveCollisions.length}{' '}
              {liveCollisions.length === 1 ? 'Team' : 'Teams'})
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {liveCollisions.map((col) => (
              <button
                key={col.teamId}
                type="button"
                onClick={() => navigate(targetView, col.teamId)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[10px] bg-black/30 border border-warning/35 text-[12.5px] text-on-surface hover:border-warning"
              >
                <span className="font-mono font-semibold text-warning">
                  {col.teamId}
                </span>
                <span className="text-text-secondary">({col.teamName})</span>
                <span className="text-warning font-medium">
                  · {col.judgeNames.join(' & ')} live now
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Dynamic Overall Summary Metrics */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
        <article className="apple-card rounded-[18px] p-4 lg:p-5 flex flex-col gap-1.5">
          <h2 className="text-[12px] font-medium text-text-secondary">
            Team Coverage
          </h2>
          <p className="text-[26px] lg:text-[34px] leading-[32px] lg:leading-[40px] tracking-[-0.025em] font-semibold text-on-surface tabular-nums">
            {formatPercent(totals.pct)}
          </p>
          <div className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden mt-1">
            <div
              className="h-full bg-gradient-to-r from-[#007AFF] to-[#64D2FF] rounded-full transition-all duration-300"
              style={{ width: `${totals.pct}%` }}
            />
          </div>
        </article>

        <article className="apple-card rounded-[18px] p-4 lg:p-5 flex flex-col gap-1.5">
          <h2 className="text-[12px] font-medium text-text-secondary">
            {activeRound === 'round2'
              ? 'Shortlisted Finalists'
              : isAdmin
              ? 'Eligible Teams'
              : 'Total Teams'}
          </h2>
          <p className="text-[26px] lg:text-[34px] leading-[32px] lg:leading-[40px] tracking-[-0.025em] font-semibold text-on-surface tabular-nums">
            {totals.expectedCount}
          </p>
          <p className="text-[13px] text-text-secondary">
            {visibleJudges.length}{' '}
            {visibleJudges.length === 1 ? 'judge' : 'active judges'}
          </p>
        </article>

        <article className="apple-card rounded-[18px] p-4 lg:p-5 flex flex-col gap-1.5">
          <h2 className="text-[12px] font-medium text-text-secondary">
            {isAdmin ? 'Teams Evaluated' : 'Your Submitted'}
          </h2>
          <p className="text-[26px] lg:text-[34px] leading-[32px] lg:leading-[40px] tracking-[-0.025em] font-semibold text-success tabular-nums">
            {totals.submittedCount}
          </p>
          <p className="text-[13px] text-text-secondary tabular-nums">
            {isAdmin
              ? `${totals.totalJudgeSubmissions} total judge marks`
              : 'Completed evaluations'}
          </p>
        </article>

        <article className="apple-card rounded-[18px] p-4 lg:p-5 flex flex-col gap-1.5">
          <h2 className="text-[12px] font-medium text-text-secondary">
            {isAdmin ? 'Awaiting First Eval' : 'Untouched by You'}
          </h2>
          <p className="text-[26px] lg:text-[34px] leading-[32px] lg:leading-[40px] tracking-[-0.025em] font-semibold text-warning tabular-nums">
            {totals.pendingCount}
          </p>
          <p className="text-[13px] text-text-secondary">
            {isAdmin ? 'Teams with 0 submissions' : 'Available to evaluate'}
          </p>
        </article>
      </section>

      {/* Judge Breakdown + Detail Inspector */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 apple-card rounded-[20px] overflow-hidden">
          <header className="px-6 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[19px] tracking-[-0.015em] font-semibold text-on-surface">
              Judge Breakdown
            </h2>
            <span className="text-[12px] font-medium text-text-secondary">
              Select a judge to inspect teams
            </span>
          </header>

          <div className="divide-y divide-white/[0.08]">
            {rows.map((row) => {
              const isSelected = activeDetail?.key === row.key;
              const isDone = row.pct === 100 && row.teams.length > 0;

              return (
                <button
                  key={row.key}
                  type="button"
                  onClick={() => setSelectedKey(row.key)}
                  className={`w-full text-left px-6 py-4 transition-colors duration-150 flex flex-col gap-2.5 ${
                    isSelected ? 'bg-white/[0.08]' : 'hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[16px] font-medium text-on-surface tracking-[-0.01em]">
                          {row.title}
                        </p>
                        {row.liveTeamId && (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] text-[10.5px] font-semibold border ${
                              row.isColliding
                                ? 'border-warning/40 bg-warning/15 text-warning'
                                : 'border-[#64D2FF]/35 bg-[#64D2FF]/10 text-[#64D2FF]'
                            }`}
                          >
                            <Radio className="w-2.5 h-2.5" />
                            {row.isColliding
                              ? `Collision · ${row.liveTeamId}`
                              : `Evaluating ${row.liveTeamId}`}
                          </span>
                        )}
                      </div>
                      <p className="text-[13px] text-text-secondary tabular-nums mt-0.5">
                        {row.subtitle}
                      </p>
                    </div>
                    <span
                      className={`text-[19px] font-semibold tabular-nums ${
                        isDone ? 'text-success' : 'text-warning'
                      }`}
                    >
                      {formatPercent(row.pct)}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isDone ? 'bg-success' : 'bg-warning'
                      }`}
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {activeDetail && (
          <aside className="apple-card rounded-[20px] p-6 flex flex-col gap-4">
            <header className="pb-3 border-b border-white/[0.08]">
              <p className="text-[12px] font-medium text-text-secondary">
                Inspector Detail · {activeRound === 'round2' ? 'Round 2' : 'Round 1'}
              </p>
              <h2 className="text-[19px] tracking-[-0.015em] font-semibold text-on-surface mt-0.5">
                {activeDetail.shortTitle}
              </h2>
            </header>

            <div className="flex flex-col gap-2">
              <p className="text-[12px] font-semibold text-warning">
                Remaining Teams ({activeDetail.pending.length})
              </p>
              {activeDetail.pending.length === 0 ? (
                <p className="text-[13px] text-text-secondary py-2">
                  Submitted for all{' '}
                  {activeRound === 'round2' ? 'shortlisted' : 'eligible'} teams.
                </p>
              ) : (
                <div className="flex flex-col gap-1.5 max-h-64 overflow-y-auto pr-1">
                  {activeDetail.pending.map((team) => (
                    <button
                      key={team.id}
                      type="button"
                      onClick={() => navigate(targetView, team.id)}
                      className="flex items-center justify-between px-3 py-2.5 rounded-[10px] bg-white/[0.06] border border-white/[0.08] hover:bg-white/[0.1] transition-colors text-left"
                    >
                      <span className="font-mono text-[13px] font-medium text-on-surface truncate">
                        {team.id} · {team.name}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-warning shrink-0 ml-2" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <p className="text-[12px] font-semibold text-success">
                Submitted Teams ({activeDetail.completed.length})
              </p>
              {activeDetail.completed.length === 0 ? (
                <p className="text-[13px] text-text-secondary">
                  No completed evaluations yet.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {activeDetail.completed.map((team) => (
                    <button
                      key={team.id}
                      type="button"
                      onClick={() => navigate(targetView, team.id)}
                      className="font-mono text-[11.5px] font-medium px-2.5 py-1 rounded-[8px] bg-success/15 text-success border border-success/20 hover:bg-success/25 transition-colors"
                    >
                      {team.id}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </aside>
        )}
      </section>
    </main>
  );
}
