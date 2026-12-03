import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  EvaluationRecord,
  EventState,
  JUDGE_IDS,
  Judge,
  ROUND_1_CRITERIA,
  ROUND_2_CRITERIA,
  Round1Scores,
  Round2Scores,
  RoundPhase,
  Team,
} from '../types/evaluation';
import {
  RankedFinalistRow,
  compareTeamIds,
  formatOrdinalRank,
  formatScore,
  getTeamFinalSummary,
  getTeamRound1Summary,
  sortFinalistsWithManualOrder,
} from './scoring';
import { isTeamEligible } from './teamEligibility';

function getExportJudges(
  activeJudges: Judge[],
  allJudges: Judge[],
  _evaluations: EvaluationRecord[],
  _roundFilter?: RoundPhase
): Judge[] {
  const source =
    activeJudges.length > 0
      ? activeJudges
      : allJudges.filter((j) => j.active);
  return [...source].sort(
    (a, b) => JUDGE_IDS.indexOf(a.id) - JUDGE_IDS.indexOf(b.id)
  );
}

function getSubmittedRecord(
  evaluations: EvaluationRecord[],
  round: RoundPhase,
  teamId: string,
  judgeId: string
): EvaluationRecord | undefined {
  return evaluations.find(
    (e) =>
      e.round === round &&
      e.teamId === teamId &&
      e.judgeId === judgeId &&
      e.status === 'Submitted'
  );
}

function judgeLabel(j: Judge): string {
  return j.shortName?.trim() || j.id.toUpperCase();
}

function r1JudgeCells(
  evaluations: EvaluationRecord[],
  teamId: string,
  judge: Judge
): Array<string | number> {
  const rec = getSubmittedRecord(evaluations, 'round1', teamId, judge.id);
  if (!rec) {
    return [...ROUND_1_CRITERIA.map(() => 'NIL'), 'NIL'];
  }
  const s = rec.scores as Round1Scores;
  return [
    ...ROUND_1_CRITERIA.map((c) => Number(s[c.key as keyof Round1Scores] ?? 0)),
    Number(rec.total),
  ];
}

function r2JudgeCells(
  evaluations: EvaluationRecord[],
  teamId: string,
  judge: Judge
): Array<string | number> {
  const rec = getSubmittedRecord(evaluations, 'round2', teamId, judge.id);
  if (!rec) {
    return [...ROUND_2_CRITERIA.map(() => 'NIL'), 'NIL'];
  }
  const s = rec.scores as Round2Scores;
  return [
    ...ROUND_2_CRITERIA.map((c) => Number(s[c.key as keyof Round2Scores] ?? 0)),
    Number(rec.total),
  ];
}

function r1JudgeTotalCell(
  evaluations: EvaluationRecord[],
  teamId: string,
  judge: Judge
): string | number {
  const rec = getSubmittedRecord(evaluations, 'round1', teamId, judge.id);
  return rec ? Number(rec.total) : 'NIL';
}

function r2JudgeTotalCell(
  evaluations: EvaluationRecord[],
  teamId: string,
  judge: Judge
): string | number {
  const rec = getSubmittedRecord(evaluations, 'round2', teamId, judge.id);
  return rec ? Number(rec.total) : 'NIL';
}

export function getRound1QualificationLabel(
  team: Team,
  eventState: EventState
): 'Selected' | 'Not Selected' | 'Pending' {
  if (team.shortlisted) return 'Selected';
  if (eventState.round1Status === 'completed' || !isTeamEligible(team)) {
    return 'Not Selected';
  }
  return 'Pending';
}

function setAutoColWidths(ws: XLSX.WorkSheet, rows: Array<Array<string | number>>) {
  if (rows.length === 0) return;
  const colCount = rows.reduce((m, r) => Math.max(m, r.length), 0);
  const widths: XLSX.ColInfo[] = [];
  for (let c = 0; c < colCount; c++) {
    let maxLen = 8;
    for (const row of rows) {
      const val = row[c] === undefined || row[c] === null ? '' : String(row[c]);
      if (val.length > maxLen) maxLen = val.length;
    }
    widths.push({ wch: Math.min(maxLen + 3, 42) });
  }
  ws['!cols'] = widths;
}

function addSheetFromRows(
  wb: XLSX.WorkBook,
  sheetName: string,
  rows: Array<Array<string | number>>
) {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  setAutoColWidths(ws, rows);
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
}

function createLandscapePdf(title: string, subtitle: string, wide = false): {
  doc: jsPDF;
  startY: number;
} {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: wide ? 'a3' : 'a4',
  });
  doc.setFillColor(18, 22, 34);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 54, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(`DATAVERSE — AGENTOPS · ${title}`, 28, 25);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(190, 204, 235);
  doc.text(`${subtitle} · Generated ${new Date().toLocaleString()}`, 28, 42);
  return { doc, startY: 66 };
}

function getLastAutoTableY(doc: jsPDF, fallback: number): number {
  const maybe = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable;
  return maybe?.finalY ? maybe.finalY + 18 : fallback;
}

function drawPdfTable(
  doc: jsPDF,
  title: string,
  head: string[],
  body: Array<Array<string | number>>,
  startY: number,
  fontSize = 7
): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = startY;
  if (y + 60 > pageHeight) {
    doc.addPage();
    y = 32;
  }
  doc.setTextColor(24, 30, 48);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(title, 28, y);

  autoTable(doc, {
    head: [head],
    body: body.map((row) => row.map((v) => String(v))),
    startY: y + 6,
    margin: { left: 28, right: 28 },
    styles: {
      fontSize,
      cellPadding: 3,
      overflow: 'linebreak',
      textColor: [24, 28, 38],
      lineColor: [215, 222, 234],
      lineWidth: 0.4,
    },
    headStyles: {
      fillColor: [30, 41, 72],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: Math.max(6, fontSize - 0.5),
    },
    alternateRowStyles: {
      fillColor: [246, 248, 252],
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.cell.raw === 'NIL') {
        data.cell.styles.textColor = [150, 155, 168];
        data.cell.styles.fontStyle = 'italic';
      }
    },
  });

  return getLastAutoTableY(doc, y + 40);
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
}

function saveWorkbookAsExcel(wb: XLSX.WorkBook, filename: string) {
  const data = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const blob = new Blob([data], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, filename);
}

function savePdfDoc(doc: jsPDF, filename: string) {
  const blob = doc.output('blob');
  triggerBlobDownload(blob, filename);
}

function triggerDualExport(saveExcel: () => void, savePdf: () => void) {
  try {
    saveExcel();
  } catch (err) {
    console.error('Excel export failed:', err);
  }
  window.setTimeout(() => {
    try {
      savePdf();
    } catch (err) {
      console.error('PDF export failed:', err);
    }
  }, 300);
}

function r1JudgeHeaders(judgeList: Judge[]): string[] {
  const headers: string[] = [];
  for (const j of judgeList) {
    const lbl = judgeLabel(j);
    for (const c of ROUND_1_CRITERIA) {
      headers.push(`${lbl} ${c.shortLabel} (/${c.max})`);
    }
    headers.push(`${lbl} Total (/50)`);
  }
  return headers;
}

function r2JudgeHeaders(judgeList: Judge[]): string[] {
  const headers: string[] = [];
  for (const j of judgeList) {
    const lbl = judgeLabel(j);
    for (const c of ROUND_2_CRITERIA) {
      headers.push(`${lbl} ${c.shortLabel} (/${c.max})`);
    }
    headers.push(`${lbl} Total (/50)`);
  }
  return headers;
}

export interface AllTeamsExportRow {
  team: Team;
  r1Score: number | null;
  r1Status: 'Selected' | 'Not Selected' | 'Pending';
  r2Score: number | null;
  finalScore: number | null;
  finalRank: number | null;
}

export function buildAllTeamsReportWorkbooks(params: {
  rows: AllTeamsExportRow[];
  activeJudges: Judge[];
  allJudges: Judge[];
  evaluations: EvaluationRecord[];
  eventState: EventState;
  filterNote?: string;
}) {
  const { rows, activeJudges, allJudges, evaluations, filterNote } = params;
  const r1Judges = getExportJudges(activeJudges, allJudges, evaluations, 'round1');
  const r2Judges = getExportJudges(activeJudges, allJudges, evaluations, 'round2');

  const masterHeader = [
    'Team ID',
    'Team Name',
    'Member Names',
    'Department',
    'College',
    'Assigned Problem Code',
    ...r1Judges.map((j) => `${judgeLabel(j)} R1 (/50)`),
    'Round 1 Score (/50)',
    'Round 1 Status',
    ...r2Judges.map((j) => `${judgeLabel(j)} R2 (/50)`),
    'Round 2 Score (/50)',
    'Final Total Score (/100)',
    'Final Rank',
  ];

  const masterBody = rows.map((row) => [
    row.team.id,
    row.team.name,
    row.team.members.join(', ') || '—',
    row.team.departmentName || '—',
    row.team.collegeName || '—',
    row.team.problemCode || '—',
    ...r1Judges.map((j) => r1JudgeTotalCell(evaluations, row.team.id, j)),
    row.r1Score === null ? 'Pending' : formatScore(row.r1Score),
    row.r1Status,
    ...r2Judges.map((j) => r2JudgeTotalCell(evaluations, row.team.id, j)),
    row.r2Score === null ? (row.team.shortlisted ? 'Pending' : 'NIL') : formatScore(row.r2Score),
    row.finalScore === null ? 'Pending' : formatScore(row.finalScore),
    row.finalRank ? formatOrdinalRank(row.finalRank) : '—',
  ]);

  const r1DetailHead = [
    'Team ID',
    'Team Name',
    'Department',
    'College',
    'Problem Code',
    ...r1JudgeHeaders(r1Judges),
    'Round 1 Official Avg (/50)',
    'Round 1 Status',
  ];
  const r1DetailBody = rows.map((row) => [
    row.team.id,
    row.team.name,
    row.team.departmentName || '—',
    row.team.collegeName || '—',
    row.team.problemCode || '—',
    ...r1Judges.flatMap((j) => r1JudgeCells(evaluations, row.team.id, j)),
    row.r1Score === null ? 'Pending' : formatScore(row.r1Score),
    row.r1Status,
  ]);

  const r2DetailHead = [
    'Final Rank',
    'Team ID',
    'Team Name',
    'Problem Code',
    ...r2JudgeHeaders(r2Judges),
    'Round 2 Official Avg (/50)',
    'Final Total (/100)',
  ];
  const r2DetailBody = rows
    .filter((r) => r.team.shortlisted)
    .map((row) => [
      row.finalRank ? formatOrdinalRank(row.finalRank) : '—',
      row.team.id,
      row.team.name,
      row.team.problemCode || '—',
      ...r2Judges.flatMap((j) => r2JudgeCells(evaluations, row.team.id, j)),
      row.r2Score === null ? 'Pending' : formatScore(row.r2Score),
      row.finalScore === null ? 'Pending' : formatScore(row.finalScore),
    ]);

  const downloadExcel = () => {
    const wb = XLSX.utils.book_new();
    addSheetFromRows(wb, 'All Teams Master', [masterHeader, ...masterBody]);
    addSheetFromRows(wb, 'R1 Judge Criteria', [r1DetailHead, ...r1DetailBody]);
    if (r2DetailBody.length > 0) {
      addSheetFromRows(wb, 'R2 Judge Criteria', [r2DetailHead, ...r2DetailBody]);
    }
    saveWorkbookAsExcel(wb, 'agentops_all_teams_master.xlsx');
  };

  const downloadPdf = () => {
    const subtitle = filterNote
      ? `All Teams Master Report (${rows.length} teams · ${filterNote})`
      : `All Teams Master Report (${rows.length} teams)`;
    const { doc, startY } = createLandscapePdf('All Teams Master Report', subtitle, true);
    let y = drawPdfTable(
      doc,
      '1. All Teams Summary & Final Standings',
      masterHeader,
      masterBody,
      startY,
      6.8
    );
    y = drawPdfTable(
      doc,
      '2. Round 1 Criterion-Wise Breakdown (NIL = Judge Did Not Submit)',
      r1DetailHead,
      r1DetailBody,
      y,
      5.8
    );
    if (r2DetailBody.length > 0) {
      drawPdfTable(
        doc,
        '3. Round 2 Criterion-Wise Breakdown (NIL = Judge Did Not Submit)',
        r2DetailHead,
        r2DetailBody,
        y,
        5.8
      );
    }
    savePdfDoc(doc, 'agentops_all_teams_master.pdf');
  };

  return { downloadExcel, downloadPdf };
}

export function buildRound1MasterReport(params: {
  teams: Team[];
  activeJudges: Judge[];
  allJudges: Judge[];
  evaluations: EvaluationRecord[];
  eventState: EventState;
}) {
  const { teams, activeJudges, allJudges, evaluations, eventState } = params;
  const r1Judges = getExportJudges(activeJudges, allJudges, evaluations, 'round1');
  const orderedTeams = [...teams].sort((a, b) => compareTeamIds(a.id, b.id));

  const headers = [
    'Team ID',
    'Team Name',
    'Member Names',
    'Department',
    'College',
    'Assigned Problem Code',
    ...r1JudgeHeaders(r1Judges),
    'Round 1 Aggregated Score (/50)',
    'Qualification Status',
  ];

  const rows = orderedTeams.map((team) => {
    const r1 = getTeamRound1Summary(team, activeJudges, evaluations);
    const qualStatus =
      team.registrationStatus === 'Withdrawn'
        ? 'Withdrawn'
        : team.reviewStatus === 'rejected'
        ? 'Rejected'
        : getRound1QualificationLabel(team, eventState);

    return [
      team.id,
      team.name,
      team.members.join(', ') || '—',
      team.departmentName || '—',
      team.collegeName || '—',
      team.problemCode || '—',
      ...r1Judges.flatMap((j) => r1JudgeCells(evaluations, team.id, j)),
      r1.officialScore === null ? 'Pending' : formatScore(r1.officialScore),
      qualStatus,
    ];
  });

  const downloadExcel = () => {
    const wb = XLSX.utils.book_new();
    addSheetFromRows(wb, 'Round 1 Master Report', [headers, ...rows]);
    saveWorkbookAsExcel(wb, 'agentops_round1_master_report.xlsx');
  };

  const downloadPdf = () => {
    const { doc, startY } = createLandscapePdf(
      'Round 1 Master Evaluation Report',
      `${orderedTeams.length} Registered Teams · ${r1Judges.length} Active Judge(s) · NIL = Judge Did Not Submit`,
      r1Judges.length >= 2
    );
    drawPdfTable(
      doc,
      'Round 1 Criterion-Wise Evaluation Matrix & Aggregated Scores',
      headers,
      rows,
      startY,
      r1Judges.length >= 3 ? 5.6 : 6.4
    );
    savePdfDoc(doc, 'agentops_round1_master_report.pdf');
  };

  return { downloadExcel, downloadPdf };
}

export function exportRound1MasterReport(params: {
  teams: Team[];
  activeJudges: Judge[];
  allJudges: Judge[];
  evaluations: EvaluationRecord[];
  eventState: EventState;
}) {
  const builders = buildRound1MasterReport(params);
  triggerDualExport(builders.downloadExcel, builders.downloadPdf);
  return builders;
}

export function buildShortlistedTeamsReport(params: {
  teams: Team[];
  activeJudges: Judge[];
  allJudges: Judge[];
  evaluations: EvaluationRecord[];
  eventState: EventState;
}) {
  const { teams, activeJudges, allJudges, evaluations, eventState } = params;
  const r1Judges = getExportJudges(activeJudges, allJudges, evaluations, 'round1');

  const shortlisted = teams
    .filter((t) => t.shortlisted && isTeamEligible(t))
    .map((team) => ({
      team,
      r1: getTeamRound1Summary(team, activeJudges, evaluations),
    }))
    .sort((a, b) => {
      const sA = a.r1.officialScore ?? -1;
      const sB = b.r1.officialScore ?? -1;
      if (sB !== sA) return sB - sA;
      return compareTeamIds(a.team.id, b.team.id);
    });

  const readinessLabel =
    eventState.round2Status === 'completed'
      ? 'Round 2 Completed'
      : eventState.round2Status === 'in_progress'
      ? 'Round 2 In Progress'
      : 'Ready for Round 2 Evaluation';

  const headers = [
    'Seed Rank',
    'Team ID',
    'Team Name',
    'Member Names',
    'Department',
    'College',
    'Assigned Problem Code',
    'Batch / Type',
    ...r1JudgeHeaders(r1Judges),
    'Round 1 Aggregated Score (/50)',
    'Round 2 Readiness Status',
  ];

  const rows = shortlisted.map(({ team, r1 }, idx) => [
    idx + 1,
    team.id,
    team.name,
    team.members.join(', ') || '—',
    team.departmentName || '—',
    team.collegeName || '—',
    team.problemCode || '—',
    team.applicationType === 'on_spot' ? 'On-Spot' : 'Online',
    ...r1Judges.flatMap((j) => r1JudgeCells(evaluations, team.id, j)),
    r1.officialScore === null ? 'Pending' : formatScore(r1.officialScore),
    readinessLabel,
  ]);

  const downloadExcel = () => {
    const wb = XLSX.utils.book_new();
    addSheetFromRows(wb, 'Shortlisted Teams Report', [headers, ...rows]);
    saveWorkbookAsExcel(wb, 'agentops_shortlisted_teams_report.xlsx');
  };

  const downloadPdf = () => {
    const { doc, startY } = createLandscapePdf(
      'Shortlisted Teams Report — Advancing to Round 2',
      `${shortlisted.length} Advancing Teams · Criterion-Wise R1 Marks Across Active Judges (NIL = Not Submitted)`,
      r1Judges.length >= 2
    );
    drawPdfTable(
      doc,
      'Shortlisted Finalists & Round 1 Criterion Breakdown',
      headers,
      rows,
      startY,
      r1Judges.length >= 3 ? 5.5 : 6.2
    );
    savePdfDoc(doc, 'agentops_shortlisted_teams_report.pdf');
  };

  return { downloadExcel, downloadPdf };
}

export function exportShortlistedTeamsReport(params: {
  teams: Team[];
  activeJudges: Judge[];
  allJudges: Judge[];
  evaluations: EvaluationRecord[];
  eventState: EventState;
}) {
  const builders = buildShortlistedTeamsReport(params);
  triggerDualExport(builders.downloadExcel, builders.downloadPdf);
  return builders;
}

function buildDeepFinalistExportTables(params: {
  rankedRows: RankedFinalistRow[];
  activeJudges: Judge[];
  allJudges: Judge[];
  evaluations: EvaluationRecord[];
}) {
  const { rankedRows, activeJudges, allJudges, evaluations } = params;
  const r1Judges = getExportJudges(activeJudges, allJudges, evaluations, 'round1');
  const r2Judges = getExportJudges(activeJudges, allJudges, evaluations, 'round2');

  const podiumHead = [
    'Final Rank',
    'Podium / Standing',
    'Team ID',
    'Team Name',
    'Member Names',
    'Department',
    'College',
    'Problem Code',
    ...r1Judges.map((j) => `${judgeLabel(j)} R1`),
    'R1 Score (/50)',
    ...r2Judges.map((j) => `${judgeLabel(j)} R2`),
    'R2 Score (/50)',
    'Final Total (/100)',
  ];

  const podiumBody = rankedRows.map((row) => [
    row.rank,
    formatOrdinalRank(row.rank),
    row.team.id,
    row.team.name,
    row.team.members.join(', ') || '—',
    row.team.departmentName || '—',
    row.team.collegeName || '—',
    row.team.problemCode || '—',
    ...r1Judges.map((j) => r1JudgeTotalCell(evaluations, row.team.id, j)),
    row.summary.r1.officialScore === null
      ? 'Pending'
      : formatScore(row.summary.r1.officialScore),
    ...r2Judges.map((j) => r2JudgeTotalCell(evaluations, row.team.id, j)),
    row.summary.r2.officialScore === null
      ? 'Pending'
      : formatScore(row.summary.r2.officialScore),
    row.summary.combinedScore === null
      ? formatScore(row.summary.displaySortScore)
      : formatScore(row.summary.combinedScore),
  ]);

  const r1CritHead = [
    'Final Rank',
    'Team ID',
    'Team Name',
    'Problem Code',
    ...r1JudgeHeaders(r1Judges),
    'R1 Aggregated (/50)',
  ];
  const r1CritBody = rankedRows.map((row) => [
    formatOrdinalRank(row.rank),
    row.team.id,
    row.team.name,
    row.team.problemCode || '—',
    ...r1Judges.flatMap((j) => r1JudgeCells(evaluations, row.team.id, j)),
    row.summary.r1.officialScore === null
      ? 'Pending'
      : formatScore(row.summary.r1.officialScore),
  ]);

  const r2CritHead = [
    'Final Rank',
    'Team ID',
    'Team Name',
    'Problem Code',
    ...r2JudgeHeaders(r2Judges),
    'R2 Aggregated (/50)',
    'Final Total (/100)',
  ];
  const r2CritBody = rankedRows.map((row) => [
    formatOrdinalRank(row.rank),
    row.team.id,
    row.team.name,
    row.team.problemCode || '—',
    ...r2Judges.flatMap((j) => r2JudgeCells(evaluations, row.team.id, j)),
    row.summary.r2.officialScore === null
      ? 'Pending'
      : formatScore(row.summary.r2.officialScore),
    row.summary.combinedScore === null
      ? formatScore(row.summary.displaySortScore)
      : formatScore(row.summary.combinedScore),
  ]);

  const combinedDeepHead = [
    'Final Rank',
    'Podium Position',
    'Team ID',
    'Team Name',
    'Member Names',
    'Department',
    'College',
    'Assigned Problem Code',
    ...r1JudgeHeaders(r1Judges),
    'Round 1 Aggregated (/50)',
    ...r2JudgeHeaders(r2Judges),
    'Round 2 Aggregated (/50)',
    'Final Combined Score (/100)',
  ];
  const combinedDeepBody = rankedRows.map((row) => [
    row.rank,
    formatOrdinalRank(row.rank),
    row.team.id,
    row.team.name,
    row.team.members.join(', ') || '—',
    row.team.departmentName || '—',
    row.team.collegeName || '—',
    row.team.problemCode || '—',
    ...r1Judges.flatMap((j) => r1JudgeCells(evaluations, row.team.id, j)),
    row.summary.r1.officialScore === null
      ? 'Pending'
      : formatScore(row.summary.r1.officialScore),
    ...r2Judges.flatMap((j) => r2JudgeCells(evaluations, row.team.id, j)),
    row.summary.r2.officialScore === null
      ? 'Pending'
      : formatScore(row.summary.r2.officialScore),
    row.summary.combinedScore === null
      ? formatScore(row.summary.displaySortScore)
      : formatScore(row.summary.combinedScore),
  ]);

  return {
    r1Judges,
    r2Judges,
    podiumHead,
    podiumBody,
    r1CritHead,
    r1CritBody,
    r2CritHead,
    r2CritBody,
    combinedDeepHead,
    combinedDeepBody,
  };
}

export function buildFinalWinnersReport(params: {
  teams: Team[];
  activeJudges: Judge[];
  allJudges: Judge[];
  evaluations: EvaluationRecord[];
  eventState: EventState;
  overrideOrderIds?: string[];
}) {
  const { teams, activeJudges, allJudges, evaluations, eventState, overrideOrderIds } =
    params;
  const rankedRows = sortFinalistsWithManualOrder(
    teams,
    eventState,
    activeJudges,
    evaluations,
    overrideOrderIds
  );

  const tables = buildDeepFinalistExportTables({
    rankedRows,
    activeJudges,
    allJudges,
    evaluations,
  });

  const downloadExcel = () => {
    const wb = XLSX.utils.book_new();
    addSheetFromRows(wb, 'Winners & Deep Breakdown', [
      tables.combinedDeepHead,
      ...tables.combinedDeepBody,
    ]);
    addSheetFromRows(wb, 'Podium Standings', [tables.podiumHead, ...tables.podiumBody]);
    addSheetFromRows(wb, 'Round 1 Criteria', [tables.r1CritHead, ...tables.r1CritBody]);
    addSheetFromRows(wb, 'Round 2 Criteria', [tables.r2CritHead, ...tables.r2CritBody]);
    saveWorkbookAsExcel(wb, 'agentops_final_winners_podium_report.xlsx');
  };

  const downloadPdf = () => {
    const rankingModeNote = rankedRows[0]?.isManuallyOrdered
      ? 'Finalized Admin Manual Rank Order'
      : 'Combined Score Order';
    const { doc, startY } = createLandscapePdf(
      'Final Winners & Podium Report',
      `${rankedRows.length} Finalists · ${rankingModeNote} · NIL = Judge Did Not Submit`,
      true
    );
    let y = drawPdfTable(
      doc,
      '1. Official Final Winners & Podium Standings',
      tables.podiumHead,
      tables.podiumBody,
      startY,
      7.2
    );
    y = drawPdfTable(
      doc,
      '2. Round 1 Criterion-Wise Breakdown (Final Rank Order)',
      tables.r1CritHead,
      tables.r1CritBody,
      y,
      5.8
    );
    drawPdfTable(
      doc,
      '3. Round 2 Criterion-Wise Breakdown (Final Rank Order)',
      tables.r2CritHead,
      tables.r2CritBody,
      y,
      5.6
    );
    savePdfDoc(doc, 'agentops_final_winners_podium_report.pdf');
  };

  return { downloadExcel, downloadPdf };
}

export function exportFinalWinnersReport(params: {
  teams: Team[];
  activeJudges: Judge[];
  allJudges: Judge[];
  evaluations: EvaluationRecord[];
  eventState: EventState;
  overrideOrderIds?: string[];
}) {
  const builders = buildFinalWinnersReport(params);
  triggerDualExport(builders.downloadExcel, builders.downloadPdf);
  return builders;
}

export function buildCompleteEventArchive(params: {
  teams: Team[];
  activeJudges: Judge[];
  allJudges: Judge[];
  evaluations: EvaluationRecord[];
  eventState: EventState;
  overrideOrderIds?: string[];
}) {
  const { teams, activeJudges, allJudges, evaluations, eventState, overrideOrderIds } =
    params;
  const rankedRows = sortFinalistsWithManualOrder(
    teams,
    eventState,
    activeJudges,
    evaluations,
    overrideOrderIds
  );

  const tables = buildDeepFinalistExportTables({
    rankedRows,
    activeJudges,
    allJudges,
    evaluations,
  });

  const rankByTeamId = new Map<string, number>();
  for (const r of rankedRows) {
    rankByTeamId.set(r.team.id, r.rank);
  }

  const allTeamsOrdered = [...teams].sort((a, b) => {
    const rA = rankByTeamId.get(a.id);
    const rB = rankByTeamId.get(b.id);
    if (rA !== undefined && rB !== undefined) return rA - rB;
    if (rA !== undefined) return -1;
    if (rB !== undefined) return 1;
    return compareTeamIds(a.id, b.id);
  });

  const allOverviewHead = [
    'Final Rank',
    'Team ID',
    'Team Name',
    'Member Names',
    'Department',
    'College',
    'Problem Code',
    'Round 1 Score (/50)',
    'Round 1 Status',
    'Round 2 Score (/50)',
    'Final Total (/100)',
  ];
  const allOverviewBody = allTeamsOrdered.map((t) => {
    const sum = getTeamFinalSummary(t, eventState, activeJudges, evaluations);
    const rnk = rankByTeamId.get(t.id);
    return [
      rnk ? formatOrdinalRank(rnk) : '—',
      t.id,
      t.name,
      t.members.join(', ') || '—',
      t.departmentName || '—',
      t.collegeName || '—',
      t.problemCode || '—',
      sum.r1.officialScore === null ? 'Pending' : formatScore(sum.r1.officialScore),
      getRound1QualificationLabel(t, eventState),
      sum.r2.officialScore === null ? (t.shortlisted ? 'Pending' : 'NIL') : formatScore(sum.r2.officialScore),
      sum.combinedScore === null ? 'Pending' : formatScore(sum.combinedScore),
    ];
  });

  const downloadExcel = () => {
    const wb = XLSX.utils.book_new();
    addSheetFromRows(wb, 'Complete Event Archive', [
      tables.combinedDeepHead,
      ...tables.combinedDeepBody,
    ]);
    addSheetFromRows(wb, 'Podium Summary', [tables.podiumHead, ...tables.podiumBody]);
    addSheetFromRows(wb, 'R1 Criteria Finalists', [tables.r1CritHead, ...tables.r1CritBody]);
    addSheetFromRows(wb, 'R2 Criteria Finalists', [tables.r2CritHead, ...tables.r2CritBody]);
    addSheetFromRows(wb, 'All Teams Registry', [allOverviewHead, ...allOverviewBody]);
    saveWorkbookAsExcel(wb, 'agentops_complete_event_master_archive.xlsx');
  };

  const downloadPdf = () => {
    const rankingModeNote = rankedRows[0]?.isManuallyOrdered
      ? 'Ordered by Finalized Manual Ranking'
      : 'Ordered by Combined Final Score';
    const { doc, startY } = createLandscapePdf(
      'Complete Event Master Archive',
      `${rankedRows.length} Round 2 Participants · ${allTeamsOrdered.length} Total Teams · ${rankingModeNote} · NIL = Judge Did Not Submit`,
      true
    );
    let y = drawPdfTable(
      doc,
      '1. Round 2 Participants — Official Podium & Combined Standings',
      tables.podiumHead,
      tables.podiumBody,
      startY,
      7
    );
    y = drawPdfTable(
      doc,
      '2. Round 1 Criterion-Wise Judge Marks (Finalized Ranking Order)',
      tables.r1CritHead,
      tables.r1CritBody,
      y,
      5.8
    );
    y = drawPdfTable(
      doc,
      '3. Round 2 Criterion-Wise Judge Marks (Finalized Ranking Order)',
      tables.r2CritHead,
      tables.r2CritBody,
      y,
      5.6
    );
    drawPdfTable(
      doc,
      '4. Complete Hackathon Roster (All Registered Teams)',
      allOverviewHead,
      allOverviewBody,
      y,
      6.8
    );
    savePdfDoc(doc, 'agentops_complete_event_master_archive.pdf');
  };

  return { downloadExcel, downloadPdf };
}

export function exportCompleteEventArchive(params: {
  teams: Team[];
  activeJudges: Judge[];
  allJudges: Judge[];
  evaluations: EvaluationRecord[];
  eventState: EventState;
  overrideOrderIds?: string[];
}) {
  const builders = buildCompleteEventArchive(params);
  triggerDualExport(builders.downloadExcel, builders.downloadPdf);
  return builders;
}
