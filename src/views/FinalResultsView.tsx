import { isTeamEligible } from '../utils/teamEligibility';
import { useMemo } from 'react';
import { Award, Download, FileText, Printer } from 'lucide-react';
import { useEvaluation } from '../context/EvaluationContext';
import {
  compareTeamIds,
  downloadFile,
  formatScore,
  getTeamFinalSummary,
} from '../utils/scoring';

export function FinalResultsView() {
  const {
    activeWorkspaceRole,
    teams,
    eventState,
    publicConfig,
    activeJudges,
    partitions,
    evaluations,
    navigate,
    publishFinalResults,
  } = useEvaluation();

  const isAdmin = activeWorkspaceRole === 'admin';

  // If Judge is viewing published standings, display publishedStandings safely
  const leaderboard = useMemo(() => {
    if (!isAdmin && publicConfig.finalResultsPublished) {
      return publicConfig.publishedStandings.map((s) => ({
        teamId: s.teamId,
        teamName: s.teamName,
        problemCode: s.problemCode,
        r1Score: s.round1Score as number | null,
        r2Score: s.round2Score as number | null,
        combined: s.finalScore as number | null,
        scoringMode: s.scoringMode,
      }));
    }

    const shortlisted = teams.filter(
      (t) => t.shortlisted && isTeamEligible(t)
    );
    return shortlisted
      .map((team) => {
        const sum = getTeamFinalSummary(
          team,
          eventState,
          activeJudges,
          partitions,
          evaluations
        );
        return {
          teamId: team.id,
          teamName: team.name,
          problemCode: team.problemCode,
          r1Score: sum.r1.officialScore,
          r2Score: sum.r2.officialScore,
          combined: sum.combinedScore,
          displaySort: sum.displaySortScore,
          scoringMode: sum.r2.scoringModeUsed,
        };
      })
      .sort((a, b) => {
        if (a.combined !== null && b.combined === null) return -1;
        if (a.combined === null && b.combined !== null) return 1;
        const diff = b.displaySort - a.displaySort;
        if (diff !== 0) return diff;
        return compareTeamIds(a.teamId, b.teamId);
      });
  }, [
    isAdmin,
    publicConfig,
    teams,
    eventState,
    activeJudges,
    partitions,
    evaluations,
  ]);

  const first = leaderboard[0];
  const second = leaderboard[1];
  const third = leaderboard[2];

  const modeLabel = (mode: string) =>
    mode === 'single_judge_exception'
      ? 'Single-Judge Exception'
      : 'Two-Judge Average';

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadSummary = () => {
    const lines = [
      'DATAVERSE — AGENTOPS — FINAL COMBINED STANDINGS',
      '=================================================',
      `Generated: ${new Date().toLocaleString()}`,
      `Shortlisted Finalists: ${leaderboard.length}`,
      `Round 2 Scoring Mode: ${modeLabel(eventState.round2ScoringMode)}`,
      '',
      'TOP 3 PODIUM',
      '------------',
      first
        ? `1st Place: ${first.teamId} — ${first.teamName} (${first.combined === null ? 'Pending' : formatScore(first.combined)} / 100 | R1: ${first.r1Score === null ? 'Pending' : formatScore(first.r1Score)}, R2: ${first.r2Score === null ? 'Pending' : formatScore(first.r2Score)})`
        : '1st Place: —',
      second
        ? `2nd Place: ${second.teamId} — ${second.teamName} (${second.combined === null ? 'Pending' : formatScore(second.combined)} / 100 | R1: ${second.r1Score === null ? 'Pending' : formatScore(second.r1Score)}, R2: ${second.r2Score === null ? 'Pending' : formatScore(second.r2Score)})`
        : '2nd Place: —',
      third
        ? `3rd Place: ${third.teamId} — ${third.teamName} (${third.combined === null ? 'Pending' : formatScore(third.combined)} / 100 | R1: ${third.r1Score === null ? 'Pending' : formatScore(third.r1Score)}, R2: ${third.r2Score === null ? 'Pending' : formatScore(third.r2Score)})`
        : '3rd Place: —',
      '',
      'COMPLETE LEADERBOARD',
      '--------------------',
      ...leaderboard.map((t, i) => {
        const r1 = t.r1Score === null ? 'Pending' : formatScore(t.r1Score);
        const r2 = t.r2Score === null ? 'Pending' : formatScore(t.r2Score);
        const total = t.combined === null ? 'Pending' : formatScore(t.combined);
        return `#${i + 1} | ${t.teamId} (${t.problemCode || '—'}) | ${t.teamName} | R1: ${r1}/50 | R2: ${r2}/50 | Final: ${total}/100 | Mode: ${modeLabel(t.scoringMode)}`;
      }),
    ];
    downloadFile(
      'agentops_final_summary.txt',
      lines.join('\n'),
      'text/plain;charset=utf-8'
    );
  };

  const handleExportCsv = () => {
    const header = [
      'Rank',
      'Team ID',
      'Problem Code',
      'Team Name',
      'Round 1 (/50)',
      'Round 2 (/50)',
      'Final (/100)',
      'Round 2 Scoring Mode',
    ];
    const rows = leaderboard.map((t, idx) =>
      [
        idx + 1,
        t.teamId,
        t.problemCode || '',
        `"${t.teamName.replace(/"/g, '""')}"`,
        t.r1Score === null ? 'Pending' : t.r1Score,
        t.r2Score === null ? 'Pending' : t.r2Score,
        t.combined === null ? 'Pending' : t.combined,
        modeLabel(t.scoringMode),
      ].join(',')
    );
    downloadFile(
      'agentops_final_results.csv',
      [header.join(','), ...rows].join('\n'),
      'text/csv;charset=utf-8'
    );
  };

  return (
    <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-9 max-w-6xl w-full flex flex-col gap-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[26px] lg:text-[32px] leading-[32px] lg:leading-[38px] tracking-[-0.025em] font-semibold text-on-surface">
            Final Results
          </h1>
          <p className="text-[14px] lg:text-[15px] text-text-secondary">
            Combined Round 1 (THINK-2-FLOW) + Round 2 (AGENTXEC) standings out of 100 · Mode:{' '}
            <span className="text-on-surface font-medium">
              {modeLabel(eventState.round2ScoringMode)}
            </span>
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              disabled={eventState.round2Status !== 'completed'}
              onClick={() => publishFinalResults()}
              className="apple-btn-primary inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-[10px] text-[12.5px] font-semibold disabled:opacity-45 whitespace-nowrap"
            >
              <Award className="w-4 h-4" />
              <span>
                {eventState.finalResultsPublished
                  ? 'Republish Results'
                  : 'Publish Final Results'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={handlePrint}
            className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-[10px] text-[12.5px] font-medium whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Print</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadSummary}
            className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-[10px] text-[12.5px] font-medium whitespace-nowrap"
          >
            <FileText className="w-4 h-4" />
            <span>Summary</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-[10px] text-[12.5px] font-medium whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </section>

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
                  Second Place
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
                  First Place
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
                  Third Place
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

      {/* Mobile Standings Cards (Zero Horizontal Scroll) */}
      <section className="md:hidden flex flex-col gap-3 no-print" aria-label="Standings cards">
        {leaderboard.length === 0 ? (
          <div className="apple-card rounded-[18px] p-8 text-center text-[14px] text-text-secondary">
            No shortlisted finalists available yet.
          </div>
        ) : (
          leaderboard.map((row, idx) => (
            <button
              key={row.teamId}
              type="button"
              disabled={!isAdmin}
              onClick={() => isAdmin && navigate('agentxec', row.teamId)}
              className="apple-card rounded-[18px] p-4 text-left flex flex-col gap-2.5 disabled:cursor-default"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[12px]">
                    <span
                      className={`font-semibold tabular-nums ${
                        idx === 0 ? 'text-[#0A84FF]' : 'text-text-secondary'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <span className="font-mono font-medium text-[#0A84FF]">
                      {row.teamId}
                    </span>
                    <span className="text-text-secondary truncate">
                      · {modeLabel(row.scoringMode)}
                    </span>
                  </div>
                  <h3 className="text-[16px] font-semibold text-on-surface truncate mt-0.5">
                    {row.teamName}
                  </h3>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[11px] text-text-secondary">Final</p>
                  <p className="text-[19px] font-semibold text-on-surface tabular-nums">
                    {row.combined === null ? 'Pending' : `${formatScore(row.combined)} / 100`}
                  </p>
                </div>
              </div>
              <div className="pt-2 border-t border-white/[0.07] flex items-center justify-between text-[12.5px] text-text-secondary tabular-nums">
                <span>R1: {row.r1Score === null ? 'Pending' : `${formatScore(row.r1Score)} / 50`}</span>
                <span>R2: {row.r2Score === null ? 'Pending' : `${formatScore(row.r2Score)} / 50`}</span>
              </div>
            </button>
          ))
        )}
      </section>

      {/* Desktop Complete Leaderboard */}
      <section className="hidden md:block print-card apple-card rounded-[20px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] bg-white/[0.03]">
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
                  Scoring Mode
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
                    colSpan={7}
                    className="py-10 px-4 text-center text-[14px] text-text-secondary"
                  >
                    No shortlisted finalists available yet.
                  </td>
                </tr>
              ) : (
                leaderboard.map((row, idx) => (
                  <tr
                    key={row.teamId}
                    onClick={() => isAdmin && navigate('agentxec', row.teamId)}
                    className={`hover:bg-white/[0.04] transition-colors ${
                      isAdmin ? 'cursor-pointer' : ''
                    }`}
                  >
                    <td
                      className={`py-3.5 px-4 text-[14px] tabular-nums ${
                        idx === 0
                          ? 'text-[#0A84FF] font-semibold'
                          : 'text-text-secondary'
                      }`}
                    >
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[13px] font-medium text-[#0A84FF]">
                      {row.teamId}
                    </td>
                    <td className="py-3.5 px-4 text-[14px] font-medium text-on-surface">
                      {row.teamName}
                    </td>
                    <td className="py-3.5 px-4 text-[12px] text-text-secondary">
                      {modeLabel(row.scoringMode)}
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
  );
}
