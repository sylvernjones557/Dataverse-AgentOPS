import { useMemo } from 'react';
import { Download, FileText, Printer } from 'lucide-react';
import { useEvaluation } from '../context/EvaluationContext';
import {
  downloadFile,
  formatScore,
  getCombinedScore,
  sortTeamsForFinalLeaderboard,
  sumRound1,
  sumRound2,
} from '../utils/scoring';

export function FinalResultsView() {
  const { state, navigate } = useEvaluation();

  const leaderboard = useMemo(
    () => sortTeamsForFinalLeaderboard(state.teams),
    [state.teams]
  );

  const first = leaderboard[0];
  const second = leaderboard[1];
  const third = leaderboard[2];

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadSummary = () => {
    const lines = [
      'AGENTOPS EVALUATION HUB — FINAL COMBINED STANDINGS',
      '===================================================',
      `Generated: ${new Date().toLocaleString()}`,
      `Shortlisted Finalists: ${leaderboard.length}`,
      '',
      'TOP 3 PODIUM',
      '------------',
      first
        ? `1st Place: ${first.id} — ${first.name} (${formatScore(getCombinedScore(first))} / 100 | R1: ${formatScore(sumRound1(first.round1Scores))}, R2: ${formatScore(sumRound2(first.round2Scores))})`
        : '1st Place: —',
      second
        ? `2nd Place: ${second.id} — ${second.name} (${formatScore(getCombinedScore(second))} / 100 | R1: ${formatScore(sumRound1(second.round1Scores))}, R2: ${formatScore(sumRound2(second.round2Scores))})`
        : '2nd Place: —',
      third
        ? `3rd Place: ${third.id} — ${third.name} (${formatScore(getCombinedScore(third))} / 100 | R1: ${formatScore(sumRound1(third.round1Scores))}, R2: ${formatScore(sumRound2(third.round2Scores))})`
        : '3rd Place: —',
      '',
      'COMPLETE LEADERBOARD',
      '--------------------',
      ...leaderboard.map((t, i) => {
        const r1 = formatScore(sumRound1(t.round1Scores));
        const r2 =
          t.round2Status === 'Pending' ? 'Pending' : formatScore(sumRound2(t.round2Scores));
        const total = formatScore(getCombinedScore(t));
        return `#${i + 1} | ${t.id} (${t.problemCode}) | ${t.name} | R1: ${r1}/50 | R2: ${r2}/50 | Final: ${total}/100`;
      }),
    ];
    downloadFile('agentops_final_summary.txt', lines.join('\n'), 'text/plain;charset=utf-8');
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
      'Round 2 Status',
    ];
    const rows = leaderboard.map((t, idx) => {
      const r1 = sumRound1(t.round1Scores);
      const r2 = t.round2Status === 'Pending' ? '' : sumRound2(t.round2Scores);
      const total = getCombinedScore(t);
      return [
        idx + 1,
        t.id,
        t.problemCode,
        `"${t.name.replace(/"/g, '""')}"`,
        r1,
        r2,
        total,
        t.round2Status,
      ].join(',');
    });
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
            Combined Round 1 (THINK-2-FLOW) and Round 2 (AGENTXEC) standings out of 100.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-9 px-3.5 rounded-[10px] text-[12.5px] font-medium whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Print Leaderboard</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadSummary}
            className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-9 px-3.5 rounded-[10px] text-[12.5px] font-medium whitespace-nowrap"
          >
            <FileText className="w-4 h-4" />
            <span>Download Summary</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="apple-btn-primary inline-flex items-center gap-1.5 min-h-9 px-4 rounded-[10px] text-[12.5px] font-semibold whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Export Results</span>
          </button>
        </div>
      </section>

      {/* Restrained Top 3 Podium */}
      {leaderboard.length >= 3 && (
        <section
          aria-label="Top three teams"
          className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end"
        >
          {/* 2nd Place */}
          {second && (
            <article className="print-card apple-card rounded-[20px] p-6 flex flex-col gap-2 order-2 md:order-1">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium text-text-secondary">
                  Second Place
                </span>
                <span className="font-mono text-[13px] font-medium text-text-secondary">
                  {second.id}
                </span>
              </div>
              <h2 className="text-[20px] tracking-[-0.015em] font-semibold text-on-surface">
                {second.name}
              </h2>
              <p className="text-[34px] leading-[40px] tracking-[-0.025em] font-semibold text-on-surface tabular-nums">
                {formatScore(getCombinedScore(second))}{' '}
                <span className="text-[14px] text-text-secondary font-normal">
                  / 100
                </span>
              </p>
              <p className="text-[12px] font-medium text-text-secondary tabular-nums">
                R1: {formatScore(sumRound1(second.round1Scores))} · R2:{' '}
                {second.round2Status === 'Pending'
                  ? '—'
                  : formatScore(sumRound2(second.round2Scores))}
              </p>
            </article>
          )}

          {/* 1st Place */}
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
                  {first.id}
                </span>
              </div>
              <h2 className="text-[26px] leading-[32px] tracking-[-0.02em] font-semibold text-on-surface">
                {first.name}
              </h2>
              <p className="text-[36px] leading-[44px] tracking-[-0.025em] font-semibold text-on-surface tabular-nums">
                {formatScore(getCombinedScore(first))}{' '}
                <span className="text-[14px] text-text-secondary font-normal">
                  / 100
                </span>
              </p>
              <p className="text-[12px] font-medium text-text-secondary tabular-nums">
                R1: {formatScore(sumRound1(first.round1Scores))} · R2:{' '}
                {first.round2Status === 'Pending'
                  ? '—'
                  : formatScore(sumRound2(first.round2Scores))}
              </p>
            </article>
          )}

          {/* 3rd Place */}
          {third && (
            <article className="print-card apple-card rounded-[20px] p-6 flex flex-col gap-2 order-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium text-text-secondary">
                  Third Place
                </span>
                <span className="font-mono text-[13px] font-medium text-text-secondary">
                  {third.id}
                </span>
              </div>
              <h2 className="text-[20px] tracking-[-0.015em] font-semibold text-on-surface">
                {third.name}
              </h2>
              <p className="text-[34px] leading-[40px] tracking-[-0.025em] font-semibold text-on-surface tabular-nums">
                {formatScore(getCombinedScore(third))}{' '}
                <span className="text-[14px] text-text-secondary font-normal">
                  / 100
                </span>
              </p>
              <p className="text-[12px] font-medium text-text-secondary tabular-nums">
                R1: {formatScore(sumRound1(third.round1Scores))} · R2:{' '}
                {third.round2Status === 'Pending'
                  ? '—'
                  : formatScore(sumRound2(third.round2Scores))}
              </p>
            </article>
          )}
        </section>
      )}

      {/* Complete Leaderboard */}
      <section className="print-card apple-card rounded-[20px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] bg-white/[0.03]">
                <th scope="col" className="py-3 px-4 text-[12px] font-medium text-text-secondary">
                  Rank
                </th>
                <th scope="col" className="py-3 px-4 text-[12px] font-medium text-text-secondary">
                  Team ID
                </th>
                <th scope="col" className="py-3 px-4 text-[12px] font-medium text-text-secondary">
                  Team Name
                </th>
                <th scope="col" className="py-3 px-4 text-[12px] font-medium text-text-secondary text-right">
                  Round 1 / 50
                </th>
                <th scope="col" className="py-3 px-4 text-[12px] font-medium text-text-secondary text-right">
                  Round 2 / 50
                </th>
                <th scope="col" className="py-3 px-4 text-[12px] font-medium text-text-secondary text-right">
                  Final / 100
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.07]">
              {leaderboard.map((team, idx) => {
                const r1 = sumRound1(team.round1Scores);
                const r2Pending = team.round2Status === 'Pending';
                const r2 = sumRound2(team.round2Scores);
                const combined = getCombinedScore(team);

                return (
                  <tr
                    key={team.id}
                    onClick={() => navigate('agentxec', team.id)}
                    className="hover:bg-white/[0.04] transition-colors cursor-pointer"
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
                      {team.id}
                    </td>
                    <td className="py-3.5 px-4 text-[14px] font-medium text-on-surface">
                      {team.name}
                    </td>
                    <td className="py-3.5 px-4 text-[14px] text-text-secondary text-right tabular-nums">
                      {formatScore(r1)}
                    </td>
                    <td className="py-3.5 px-4 text-[14px] text-text-secondary text-right tabular-nums">
                      {r2Pending ? 'Pending' : formatScore(r2)}
                    </td>
                    <td className="py-3.5 px-4 text-[17px] font-semibold text-on-surface text-right tabular-nums">
                      {formatScore(combined)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
