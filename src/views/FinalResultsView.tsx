import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  GripVertical,
  Lock,
  Printer,
  RotateCcw,
} from 'lucide-react';
import { AppleModal } from '../components/AppleModal';
import { useEvaluation } from '../context/EvaluationContext';
import {
  formatOrdinalRank,
  formatScore,
  sortFinalistsWithManualOrder,
  validateRound2Completion,
} from '../utils/scoring';
import {
  buildCompleteEventArchive,
  buildFinalWinnersReport,
} from '../utils/reportExports';

export function FinalResultsView() {
  const {
    activeWorkspaceRole,
    teams,
    eventState,
    publicConfig,
    judges,
    activeJudges,
    evaluations,
    navigate,
    saveManualFinalOrder,
    publishFinalResults,
    completeRound2,
  } = useEvaluation();

  const isAdmin = activeWorkspaceRole === 'admin';
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [r2ModalOpen, setR2ModalOpen] = useState(false);
  const [downloadReadyKind, setDownloadReadyKind] = useState<
    'round2' | 'winners' | null
  >(null);

  const rankedRows = useMemo(
    () =>
      sortFinalistsWithManualOrder(teams, eventState, activeJudges, evaluations),
    [teams, eventState, activeJudges, evaluations]
  );

  const r2Validation = useMemo(
    () => validateRound2Completion(teams, eventState, activeJudges, evaluations),
    [teams, eventState, activeJudges, evaluations]
  );

  const leaderboard = useMemo(() => {
    if (!isAdmin && publicConfig.finalResultsPublished) {
      return publicConfig.publishedStandings.map((s) => ({
        rank: s.rank,
        teamId: s.teamId,
        teamName: s.teamName,
        problemCode: s.problemCode,
        collegeName: '',
        departmentName: '',
        r1Score: s.round1Score as number | null,
        r2Score: s.round2Score as number | null,
        combined: s.finalScore as number | null,
        scoringMode: s.scoringMode,
      }));
    }

    return rankedRows.map(({ team, summary, rank }) => ({
      rank,
      teamId: team.id,
      teamName: team.name,
      problemCode: team.problemCode,
      collegeName: team.collegeName ?? '',
      departmentName: team.departmentName ?? '',
      r1Score: summary.r1.officialScore,
      r2Score: summary.r2.officialScore,
      combined: summary.combinedScore,
      scoringMode: summary.r2.scoringModeUsed,
    }));
  }, [isAdmin, publicConfig, rankedRows]);

  const hasManualOrder = Boolean(
    eventState.manualFinalOrder && eventState.manualFinalOrder.length > 0
  );

  const moveTeamOrder = async (teamId: string, direction: 'up' | 'down') => {
    const ids = leaderboard.map((r) => r.teamId);
    const idx = ids.indexOf(teamId);
    if (idx === -1) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= ids.length) return;
    const nextIds = [...ids];
    const [moved] = nextIds.splice(idx, 1);
    nextIds.splice(swapIdx, 0, moved);
    setBusy(true);
    try {
      await saveManualFinalOrder(nextIds);
    } finally {
      setBusy(false);
    }
  };

  const dropReorder = async (targetTeamId: string) => {
    if (!draggedId || draggedId === targetTeamId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    const ids = leaderboard.map((r) => r.teamId);
    const fromIdx = ids.indexOf(draggedId);
    const toIdx = ids.indexOf(targetTeamId);
    setDraggedId(null);
    setDragOverId(null);
    if (fromIdx === -1 || toIdx === -1) return;

    const nextIds = [...ids];
    const [moved] = nextIds.splice(fromIdx, 1);
    nextIds.splice(toIdx, 0, moved);
    setBusy(true);
    try {
      await saveManualFinalOrder(nextIds);
    } finally {
      setBusy(false);
    }
  };

  const resetToScoreOrder = async () => {
    setBusy(true);
    try {
      await saveManualFinalOrder([]);
    } finally {
      setBusy(false);
    }
  };

  const first = leaderboard[0];
  const second = leaderboard[1];
  const third = leaderboard[2];

  const modeLabel = (mode: string) =>
    mode === 'single_judge_exception'
      ? 'Single-Judge Exception'
      : 'Multi-Judge Average';

  return (
    <>
      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-9 max-w-6xl w-full flex flex-col gap-6">
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-[26px] lg:text-[32px] leading-[32px] lg:leading-[38px] tracking-[-0.025em] font-semibold text-on-surface">
              Final Results
            </h1>
            <p className="text-[14px] lg:text-[15px] text-text-secondary">
              Combined Round 1 (THINK-2-FLOW) + Round 2 (AGENTXEC) standings out of 100 ·{' '}
              <span className="text-on-surface font-medium">
                {hasManualOrder ? 'Admin Manual Rank Order Active' : modeLabel(eventState.round2ScoringMode)}
              </span>
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            {isAdmin && hasManualOrder && (
              <button
                type="button"
                disabled={busy}
                onClick={resetToScoreOrder}
                className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-3 rounded-[10px] text-[12.5px] font-medium whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Order</span>
              </button>
            )}

            {isAdmin && eventState.round2Status !== 'completed' && (
              <button
                type="button"
                disabled={busy || leaderboard.length === 0}
                onClick={() => setR2ModalOpen(true)}
                className="apple-btn-primary inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-[10px] text-[12.5px] font-semibold disabled:opacity-45 whitespace-nowrap shrink-0"
              >
                <Lock className="w-4 h-4" />
                <span>Complete Round 2</span>
              </button>
            )}

            {isAdmin && (
              <button
                type="button"
                disabled={busy || eventState.round2Status !== 'completed' || leaderboard.length === 0}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await publishFinalResults(
                      hasManualOrder ? leaderboard.map((r) => r.teamId) : undefined
                    );
                    setDownloadReadyKind('winners');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="apple-btn-primary inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-[10px] text-[12.5px] font-semibold disabled:opacity-45 whitespace-nowrap shrink-0"
              >
                <Award className="w-4 h-4" />
                <span>
                  {eventState.finalResultsPublished
                    ? 'Republish Final Results'
                    : 'Publish Final Results'}
                </span>
              </button>
            )}

            {isAdmin && (
              <>
                <button
                  type="button"
                  disabled={leaderboard.length === 0}
                  onClick={() =>
                    buildFinalWinnersReport({
                      teams,
                      activeJudges,
                      allJudges: judges,
                      evaluations,
                      eventState,
                    }).downloadExcel()
                  }
                  className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-3 rounded-[10px] text-[12.5px] font-medium whitespace-nowrap shrink-0 disabled:opacity-45"
                >
                  <FileSpreadsheet className="w-4 h-4 text-success" />
                  <span>Winners Excel</span>
                </button>
                <button
                  type="button"
                  disabled={leaderboard.length === 0}
                  onClick={() =>
                    buildFinalWinnersReport({
                      teams,
                      activeJudges,
                      allJudges: judges,
                      evaluations,
                      eventState,
                    }).downloadPdf()
                  }
                  className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-3 rounded-[10px] text-[12.5px] font-medium whitespace-nowrap shrink-0 disabled:opacity-45"
                >
                  <FileText className="w-4 h-4 text-[#64D2FF]" />
                  <span>Winners PDF</span>
                </button>
              </>
            )}

            {isAdmin && eventState.round2Status === 'completed' && (
              <>
                <button
                  type="button"
                  disabled={leaderboard.length === 0}
                  onClick={() =>
                    buildCompleteEventArchive({
                      teams,
                      activeJudges,
                      allJudges: judges,
                      evaluations,
                      eventState,
                    }).downloadExcel()
                  }
                  className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-3 rounded-[10px] text-[12.5px] font-medium whitespace-nowrap shrink-0 disabled:opacity-45"
                >
                  <FileSpreadsheet className="w-4 h-4 text-success" />
                  <span>Archive Excel</span>
                </button>
                <button
                  type="button"
                  disabled={leaderboard.length === 0}
                  onClick={() =>
                    buildCompleteEventArchive({
                      teams,
                      activeJudges,
                      allJudges: judges,
                      evaluations,
                      eventState,
                    }).downloadPdf()
                  }
                  className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-3 rounded-[10px] text-[12.5px] font-medium whitespace-nowrap shrink-0 disabled:opacity-45"
                >
                  <FileText className="w-4 h-4 text-[#64D2FF]" />
                  <span>Archive PDF</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-3 rounded-[10px] text-[12.5px] font-medium whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              <span>Print</span>
            </button>
          </div>
        </section>

        {isAdmin && leaderboard.length > 1 && (
          <section className="no-print apple-card rounded-[14px] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-text-secondary">
            <span>
              Drag rows (or use Move Up / Down controls) to manually finalize podium and standing order before clicking <strong className="text-on-surface">Publish Final Results</strong> or <strong className="text-on-surface">Complete Round 2</strong>.
            </span>
            <span className="font-mono text-[11.5px] text-[#64D2FF]">
              {hasManualOrder ? 'Manual ranking saved' : 'Score-sorted (default)'}
            </span>
          </section>
        )}

        {/* Top 3 Podium */}
        {leaderboard.length >= 3 && (
          <section
            aria-label="Top three teams"
            className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end"
          >
            {second && (
              <article className="print-card apple-card rounded-[20px] p-6 flex flex-col gap-2 order-2 md:order-1">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium text-text-secondary">
                    2nd Place
                  </span>
                  <span className="font-mono text-[13px] font-medium text-text-secondary">
                    {second.teamId}
                  </span>
                </div>
                <h2 className="text-[20px] tracking-[-0.015em] font-semibold text-on-surface">
                  {second.teamName}
                </h2>
                <p className="text-[34px] leading-[40px] tracking-[-0.025em] font-semibold text-on-surface tabular-nums">
                  {second.combined === null ? 'Pending' : formatScore(second.combined)}{' '}
                  {second.combined !== null && (
                    <span className="text-[14px] text-text-secondary font-normal">
                      / 100
                    </span>
                  )}
                </p>
                <p className="text-[12px] font-medium text-text-secondary tabular-nums">
                  R1: {second.r1Score === null ? '—' : formatScore(second.r1Score)} · R2:{' '}
                  {second.r2Score === null ? 'Pending' : formatScore(second.r2Score)}
                </p>
              </article>
            )}

            {first && (
              <article
                className="print-card apple-card border-[#0A84FF]/40 rounded-[20px] p-6 flex flex-col gap-2 order-1 md:order-2"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 50% 0%, rgba(10, 132, 255, 0.16), transparent 70%)',
                  boxShadow:
                    'inset 0 0.5px 0 0 rgba(100, 210, 255, 0.35), 0 8px 28px rgba(0, 0, 0, 0.45)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-[#64D2FF]">
                    1st Place
                  </span>
                  <span className="font-mono text-[13px] font-medium text-[#64D2FF]">
                    {first.teamId}
                  </span>
                </div>
                <h2 className="text-[26px] leading-[32px] tracking-[-0.02em] font-semibold text-on-surface">
                  {first.teamName}
                </h2>
                <p className="text-[36px] leading-[44px] tracking-[-0.025em] font-semibold text-on-surface tabular-nums">
                  {first.combined === null ? 'Pending' : formatScore(first.combined)}{' '}
                  {first.combined !== null && (
                    <span className="text-[14px] text-text-secondary font-normal">
                      / 100
                    </span>
                  )}
                </p>
                <p className="text-[12px] font-medium text-text-secondary tabular-nums">
                  R1: {first.r1Score === null ? '—' : formatScore(first.r1Score)} · R2:{' '}
                  {first.r2Score === null ? 'Pending' : formatScore(first.r2Score)}
                </p>
              </article>
            )}

            {third && (
              <article className="print-card apple-card rounded-[20px] p-6 flex flex-col gap-2 order-3">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium text-text-secondary">
                    3rd Place
                  </span>
                  <span className="font-mono text-[13px] font-medium text-text-secondary">
                    {third.teamId}
                  </span>
                </div>
                <h2 className="text-[20px] tracking-[-0.015em] font-semibold text-on-surface">
                  {third.teamName}
                </h2>
                <p className="text-[34px] leading-[40px] tracking-[-0.025em] font-semibold text-on-surface tabular-nums">
                  {third.combined === null ? 'Pending' : formatScore(third.combined)}{' '}
                  {third.combined !== null && (
                    <span className="text-[14px] text-text-secondary font-normal">
                      / 100
                    </span>
                  )}
                </p>
                <p className="text-[12px] font-medium text-text-secondary tabular-nums">
                  R1: {third.r1Score === null ? '—' : formatScore(third.r1Score)} · R2:{' '}
                  {third.r2Score === null ? 'Pending' : formatScore(third.r2Score)}
                </p>
              </article>
            )}
          </section>
        )}

        {/* Mobile Standings Cards */}
        <section className="md:hidden flex flex-col gap-3 no-print" aria-label="Standings cards">
          {leaderboard.length === 0 ? (
            <div className="apple-card rounded-[18px] p-8 text-center text-[14px] text-text-secondary">
              No shortlisted finalists available yet.
            </div>
          ) : (
            leaderboard.map((row, idx) => (
              <div
                key={row.teamId}
                className="apple-card rounded-[18px] p-4 flex flex-col gap-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    disabled={!isAdmin}
                    onClick={() => isAdmin && navigate('agentxec', row.teamId)}
                    className="min-w-0 text-left disabled:cursor-default"
                  >
                    <div className="flex items-center gap-2 text-[12px]">
                      <span
                        className={`font-semibold tabular-nums ${
                          idx < 3 ? 'text-[#64D2FF]' : 'text-text-secondary'
                        }`}
                      >
                        {formatOrdinalRank(idx + 1)}
                      </span>
                      <span className="font-mono font-medium text-[#0A84FF]">
                        {row.teamId}
                      </span>
                      {row.problemCode && (
                        <span className="font-mono text-text-secondary">
                          · {row.problemCode}
                        </span>
                      )}
                    </div>
                    <h3 className="text-[16px] font-semibold text-on-surface truncate mt-0.5">
                      {row.teamName}
                    </h3>
                  </button>
                  <div className="text-right shrink-0">
                    <p className="text-[11px] text-text-secondary">Final</p>
                    <p className="text-[19px] font-semibold text-on-surface tabular-nums">
                      {row.combined === null ? 'Pending' : `${formatScore(row.combined)} / 100`}
                    </p>
                  </div>
                </div>
                <div className="pt-2 border-t border-white/[0.07] flex items-center justify-between text-[12.5px] text-text-secondary tabular-nums">
                  <span>
                    R1: {row.r1Score === null ? 'Pending' : `${formatScore(row.r1Score)}`} · R2:{' '}
                    {row.r2Score === null ? 'Pending' : `${formatScore(row.r2Score)}`}
                  </span>
                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={busy || idx === 0}
                        onClick={() => moveTeamOrder(row.teamId, 'up')}
                        aria-label={`Move ${row.teamName} up`}
                        className="p-1.5 rounded-[7px] bg-white/[0.06] border border-white/[0.08] text-on-surface disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={busy || idx === leaderboard.length - 1}
                        onClick={() => moveTeamOrder(row.teamId, 'down')}
                        aria-label={`Move ${row.teamName} down`}
                        className="p-1.5 rounded-[7px] bg-white/[0.06] border border-white/[0.08] text-on-surface disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </section>

        {/* Desktop Complete Leaderboard with Drag & Drop + Reorder Buttons */}
        <section className="hidden md:block print-card apple-card rounded-[20px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] bg-white/[0.03]">
                  {isAdmin && (
                    <th className="py-3 px-3 text-[12px] font-medium text-text-secondary no-print w-24">
                      Order
                    </th>
                  )}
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
                    Problem
                  </th>
                  <th className="py-3 px-4 text-[12px] font-medium text-text-secondary text-right">
                    Round 1 / 50
                  </th>
                  <th className="py-3 px-4 text-[12px] font-medium text-text-secondary text-right">
                    Round 2 / 50
                  </th>
                  <th className="py-3 px-4 text-[12px] font-medium text-text-secondary text-right">
                    Final / 100
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07]">
                {leaderboard.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isAdmin ? 8 : 7}
                      className="py-10 px-4 text-center text-[14px] text-text-secondary"
                    >
                      No shortlisted finalists available yet.
                    </td>
                  </tr>
                ) : (
                  leaderboard.map((row, idx) => (
                    <tr
                      key={row.teamId}
                      draggable={isAdmin && !busy}
                      onDragStart={() => setDraggedId(row.teamId)}
                      onDragOver={(e) => {
                        if (!isAdmin) return;
                        e.preventDefault();
                        if (dragOverId !== row.teamId) {
                          setDragOverId(row.teamId);
                        }
                      }}
                      onDragLeave={() => {
                        if (dragOverId === row.teamId) setDragOverId(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        void dropReorder(row.teamId);
                      }}
                      onDragEnd={() => {
                        setDraggedId(null);
                        setDragOverId(null);
                      }}
                      className={`transition-colors ${
                        dragOverId === row.teamId && draggedId !== row.teamId
                          ? 'bg-[#0A84FF]/15 border-t-2 border-[#0A84FF]'
                          : 'hover:bg-white/[0.04]'
                      }`}
                    >
                      {isAdmin && (
                        <td className="py-3 px-3 no-print">
                          <div className="flex items-center gap-1">
                            <span
                              className="p-1 text-[#98989D] cursor-grab active:cursor-grabbing"
                              title="Drag to reorder"
                            >
                              <GripVertical className="w-4 h-4" />
                            </span>
                            <button
                              type="button"
                              disabled={busy || idx === 0}
                              onClick={() => moveTeamOrder(row.teamId, 'up')}
                              aria-label={`Move ${row.teamName} up`}
                              className="p-1 rounded-[6px] bg-white/[0.05] hover:bg-white/[0.12] text-text-secondary hover:text-white disabled:opacity-25"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={busy || idx === leaderboard.length - 1}
                              onClick={() => moveTeamOrder(row.teamId, 'down')}
                              aria-label={`Move ${row.teamName} down`}
                              className="p-1 rounded-[6px] bg-white/[0.05] hover:bg-white/[0.12] text-text-secondary hover:text-white disabled:opacity-25"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                      <td
                        className={`py-3.5 px-4 text-[14px] tabular-nums font-semibold ${
                          idx < 3 ? 'text-[#64D2FF]' : 'text-text-secondary'
                        }`}
                      >
                        {formatOrdinalRank(idx + 1)}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[13px] font-medium text-[#0A84FF]">
                        <button
                          type="button"
                          disabled={!isAdmin}
                          onClick={() => isAdmin && navigate('agentxec', row.teamId)}
                          className={isAdmin ? 'hover:underline' : 'cursor-default'}
                        >
                          {row.teamId}
                        </button>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-[14px] font-medium text-on-surface">
                          {row.teamName}
                        </p>
                        {(row.collegeName || row.departmentName) && (
                          <p className="text-[11.5px] text-text-secondary">
                            {row.collegeName}
                            {row.departmentName ? ` · ${row.departmentName}` : ''}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[12.5px] text-text-secondary">
                        {row.problemCode || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-[14px] text-text-secondary text-right tabular-nums">
                        {row.r1Score === null ? 'Pending' : formatScore(row.r1Score)}
                      </td>
                      <td className="py-3.5 px-4 text-[14px] text-text-secondary text-right tabular-nums">
                        {row.r2Score === null ? 'Pending' : formatScore(row.r2Score)}
                      </td>
                      <td className="py-3.5 px-4 text-[17px] font-semibold text-on-surface text-right tabular-nums">
                        {row.combined === null ? 'Pending' : formatScore(row.combined)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* Complete Round 2 Validation Modal */}
      <AppleModal
        open={r2ModalOpen}
        onClose={() => setR2ModalOpen(false)}
        maxWidthClass="max-w-lg"
      >
        <h2 className="text-[19px] font-semibold text-on-surface">
          Complete &amp; Lock Round 2 (AGENTXEC)?
        </h2>
        <p className="text-[13.5px] text-text-secondary">
          Finalists covered:{' '}
          <span className="font-semibold text-on-surface tabular-nums">
            {r2Validation.submittedCount} / {r2Validation.expectedCount}
          </span>{' '}
          ({r2Validation.totalJudgeSubmissions ?? 0} total judge marks). Completing Round 2 locks judging and automatically downloads the Complete Event Master Archive (Excel &amp; PDF) in your finalized rank order.
        </p>

        {!r2Validation.valid && (
          <div className="rounded-[14px] bg-danger/10 border border-danger/30 p-3.5 flex flex-col gap-2">
            <p className="text-[13px] font-semibold text-danger">
              Cannot Complete Round 2: {r2Validation.missing.length} Finalist(s) Without Submitted Marks
            </p>
            <div className="max-h-36 overflow-y-auto text-[12px] text-text-secondary space-y-1 font-mono">
              {r2Validation.missing.map((m) => (
                <div key={`${m.teamId}-${m.judgeId}`}>
                  {m.teamId} ({m.teamName}) · Needs {m.judgeName}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setR2ModalOpen(false)}
            className="apple-btn-secondary min-h-10 px-4 rounded-[11px] text-[14px] font-medium"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || !r2Validation.valid}
            onClick={async () => {
              setBusy(true);
              try {
                await completeRound2(
                  hasManualOrder ? leaderboard.map((r) => r.teamId) : undefined
                );
                setR2ModalOpen(false);
                setDownloadReadyKind('round2');
              } finally {
                setBusy(false);
              }
            }}
            className="apple-btn-primary min-h-10 px-4 rounded-[11px] text-[14px] font-semibold disabled:opacity-45"
          >
            Confirm &amp; Lock Round 2
          </button>
        </div>
      </AppleModal>

      {/* Post-Action Download Data Modal */}
      <AppleModal
        open={Boolean(downloadReadyKind)}
        onClose={() => setDownloadReadyKind(null)}
        maxWidthClass="max-w-md"
      >
        <div className="flex items-center gap-2.5 text-success">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <h2 className="text-[19px] font-semibold text-on-surface">
            {downloadReadyKind === 'round2'
              ? 'Round 2 Completed — Download Data'
              : 'Final Results Published — Download Data'}
          </h2>
        </div>
        <p className="text-[13.5px] text-text-secondary leading-relaxed">
          {downloadReadyKind === 'round2'
            ? 'Round 2 is locked. Click below to download the Complete Event Master Archive (Excel or PDF).'
            : 'Official podium standings are published live. Click below to download the Winners & Podium Report (Excel or PDF).'}
        </p>
        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => {
              if (downloadReadyKind === 'round2') {
                buildCompleteEventArchive({
                  teams,
                  activeJudges,
                  allJudges: judges,
                  evaluations,
                  eventState: { ...eventState, round2Status: 'completed' },
                  overrideOrderIds: hasManualOrder
                    ? leaderboard.map((r) => r.teamId)
                    : undefined,
                }).downloadExcel();
              } else {
                buildFinalWinnersReport({
                  teams,
                  activeJudges,
                  allJudges: judges,
                  evaluations,
                  eventState: { ...eventState, finalResultsPublished: true },
                  overrideOrderIds: hasManualOrder
                    ? leaderboard.map((r) => r.teamId)
                    : undefined,
                }).downloadExcel();
              }
            }}
            className="apple-btn-primary inline-flex items-center justify-center gap-2 min-h-10 px-4 rounded-[11px] text-[13.5px] font-semibold flex-1 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Download Data (Excel)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (downloadReadyKind === 'round2') {
                buildCompleteEventArchive({
                  teams,
                  activeJudges,
                  allJudges: judges,
                  evaluations,
                  eventState: { ...eventState, round2Status: 'completed' },
                  overrideOrderIds: hasManualOrder
                    ? leaderboard.map((r) => r.teamId)
                    : undefined,
                }).downloadPdf();
              } else {
                buildFinalWinnersReport({
                  teams,
                  activeJudges,
                  allJudges: judges,
                  evaluations,
                  eventState: { ...eventState, finalResultsPublished: true },
                  overrideOrderIds: hasManualOrder
                    ? leaderboard.map((r) => r.teamId)
                    : undefined,
                }).downloadPdf();
              }
            }}
            className="apple-btn-secondary inline-flex items-center justify-center gap-2 min-h-10 px-4 rounded-[11px] text-[13.5px] font-semibold flex-1 whitespace-nowrap"
          >
            <FileText className="w-4 h-4 text-[#64D2FF]" />
            <span>Download Data (PDF)</span>
          </button>
        </div>
        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={() => setDownloadReadyKind(null)}
            className="apple-btn-secondary min-h-9 px-4 rounded-[10px] text-[13px] font-medium"
          >
            Done
          </button>
        </div>
      </AppleModal>
    </>
  );
}
