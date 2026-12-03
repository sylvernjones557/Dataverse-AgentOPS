import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable, { Styles } from 'jspdf-autotable';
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
import { formatTeamContactsText } from './teamContacts';

const A4_MARGIN_X = 24;
const A4_HEADER_HEIGHT = 54;
const A4_CONT_TOP_MARGIN = 44;
const A4_BOTTOM_MARGIN = 30;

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

function createA4LandscapePdf(title: string, subtitle: string): {
  doc: jsPDF;
  startY: number;
} {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4',
  });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Top Executive Header Band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, A4_HEADER_HEIGHT, 'F');
  doc.setFillColor(99, 102, 241);
  doc.rect(0, A4_HEADER_HEIGHT - 2.5, pageWidth, 2.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text(`DATAVERSE — AGENTOPS · ${title}`, A4_MARGIN_X, 23);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(subtitle, A4_MARGIN_X, 40);

  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Department of Data Science · Loyola College`,
    pageWidth - A4_MARGIN_X,
    22,
    { align: 'right' }
  );
  doc.text(
    `Generated ${new Date().toLocaleString()}`,
    pageWidth - A4_MARGIN_X,
    38,
    { align: 'right' }
  );

  return { doc, startY: A4_HEADER_HEIGHT + 12 };
}

function drawPdfKpiStrip(
  doc: jsPDF,
  items: Array<{ label: string; value: string; accent?: 'indigo' | 'green' | 'slate' }>,
  startY: number
): number {
  if (items.length === 0) return startY;
  const pageWidth = doc.internal.pageSize.getWidth();
  const usableWidth = pageWidth - A4_MARGIN_X * 2;
  const gap = 10;
  const cardWidth = (usableWidth - gap * (items.length - 1)) / items.length;
  const cardHeight = 36;

  items.forEach((item, idx) => {
    const x = A4_MARGIN_X + idx * (cardWidth + gap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.6);
    doc.roundedRect(x, startY, cardWidth, cardHeight, 4, 4, 'FD');

    if (item.accent === 'green') {
      doc.setFillColor(16, 185, 129);
    } else if (item.accent === 'indigo') {
      doc.setFillColor(99, 102, 241);
    } else {
      doc.setFillColor(100, 116, 139);
    }
    doc.rect(x, startY + 6, 2.5, cardHeight - 12, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(item.label.toUpperCase(), x + 9, startY + 13);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(item.value, x + 9, startY + 28, { maxWidth: cardWidth - 16 });
  });

  return startY + cardHeight + 14;
}

function drawPodiumHighlightStrip(
  doc: jsPDF,
  rankedRows: RankedFinalistRow[],
  startY: number
): number {
  const top3 = rankedRows.slice(0, 3);
  if (top3.length === 0) return startY;

  const pageWidth = doc.internal.pageSize.getWidth();
  const usableWidth = pageWidth - A4_MARGIN_X * 2;
  const gap = 10;
  const cardWidth = (usableWidth - gap * 2) / 3;
  const cardHeight = 46;

  const palette: Array<{ fill: [number, number, number]; border: [number, number, number]; badge: [number, number, number] }> = [
    { fill: [254, 249, 231], border: [217, 169, 44], badge: [180, 130, 10] },
    { fill: [244, 246, 250], border: [148, 163, 184], badge: [71, 85, 105] },
    { fill: [253, 244, 238], border: [194, 120, 74], badge: [154, 82, 38] },
  ];

  top3.forEach((row, idx) => {
    const x = A4_MARGIN_X + idx * (cardWidth + gap);
    const style = palette[idx] ?? palette[2];
    doc.setFillColor(...style.fill);
    doc.setDrawColor(...style.border);
    doc.setLineWidth(0.8);
    doc.roundedRect(x, startY, cardWidth, cardHeight, 5, 5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...style.badge);
    doc.text(
      `${formatOrdinalRank(row.rank).toUpperCase()} PLACE · ${row.team.id}`,
      x + 9,
      startY + 13
    );

    const scoreText =
      row.summary.combinedScore === null
        ? `${formatScore(row.summary.displaySortScore)} / 100`
        : `${formatScore(row.summary.combinedScore)} / 100`;
    doc.text(scoreText, x + cardWidth - 9, startY + 13, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(row.team.name, x + 9, startY + 27, { maxWidth: cardWidth - 18 });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    const sub = [
      row.team.collegeName || row.team.departmentName || '',
      row.team.problemCode ? `Chit: ${row.team.problemCode}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    doc.text(sub || row.team.members.join(', '), x + 9, startY + 39, {
      maxWidth: cardWidth - 18,
    });
  });

  return startY + cardHeight + 14;
}

function finalizeA4PdfPages(doc: jsPDF, title: string, subtitle: string) {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    if (p >= 2) {
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, pageWidth, 28, 'F');
      doc.setFillColor(99, 102, 241);
      doc.rect(0, 28, pageWidth, 1.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(255, 255, 255);
      doc.text(`DATAVERSE — AGENTOPS · ${title}`, A4_MARGIN_X, 18);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(190, 204, 235);
      doc.text(subtitle, pageWidth - A4_MARGIN_X, 18, {
        align: 'right',
        maxWidth: pageWidth * 0.45,
      });
    }

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.5);
    doc.line(A4_MARGIN_X, pageHeight - 24, pageWidth - A4_MARGIN_X, pageHeight - 24);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'DATAVERSE — AGENTOPS · Official A4 Printout · NIL = Judge Did Not Submit (Excluded Judges Omitted)',
      A4_MARGIN_X,
      pageHeight - 12
    );
    doc.setFont('helvetica', 'bold');
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - A4_MARGIN_X, pageHeight - 12, {
      align: 'right',
    });
  }
}

function getLastAutoTableY(doc: jsPDF, fallback: number): number {
  const maybe = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable;
  return maybe?.finalY ? maybe.finalY + 18 : fallback;
}

type ColStyleMap = Record<number, Partial<Styles>>;

interface GroupedRowMeta {
  teamGroupIndex: number;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
}

function drawA4Table(params: {
  doc: jsPDF;
  title: string;
  sectionNote?: string;
  head: string[];
  body: Array<Array<string | number>>;
  startY: number;
  fontSize?: number;
  columnStyles?: ColStyleMap;
  groupedMeta?: GroupedRowMeta[];
  startOnNewPage?: boolean;
}): number {
  const {
    doc,
    title,
    sectionNote,
    head,
    body,
    startY,
    fontSize = 7.8,
    columnStyles,
    groupedMeta,
    startOnNewPage = false,
  } = params;

  const pageHeight = doc.internal.pageSize.getHeight();
  let y = startY;
  if (startOnNewPage || y + 72 > pageHeight - A4_BOTTOM_MARGIN) {
    doc.addPage();
    y = A4_CONT_TOP_MARGIN;
  }

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text(title, A4_MARGIN_X, y);

  if (sectionNote) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(100, 116, 139);
    doc.text(sectionNote, A4_MARGIN_X, y + 11);
  }

  const tableStartY = sectionNote ? y + 17 : y + 7;

  autoTable(doc, {
    head: [head],
    body: body.map((row) => row.map((v) => String(v))),
    startY: tableStartY,
    margin: {
      left: A4_MARGIN_X,
      right: A4_MARGIN_X,
      top: A4_CONT_TOP_MARGIN,
      bottom: A4_BOTTOM_MARGIN,
    },
    tableWidth: 'auto',
    rowPageBreak: 'avoid',
    styles: {
      fontSize,
      cellPadding: { top: 4, right: 4, bottom: 4, left: 4 },
      overflow: 'linebreak',
      valign: 'middle',
      textColor: [24, 28, 38],
      lineColor: [215, 222, 234],
      lineWidth: 0.4,
    },
    headStyles: {
      fillColor: [30, 41, 72],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: Math.max(6.8, fontSize - 0.4),
      cellPadding: { top: 5, right: 4, bottom: 5, left: 4 },
      valign: 'middle',
    },
    alternateRowStyles: groupedMeta
      ? undefined
      : {
          fillColor: [246, 248, 252],
        },
    columnStyles,
    didParseCell: (data) => {
      if (data.section !== 'body') return;
      const raw = String(data.cell.raw ?? '');
      if (groupedMeta && groupedMeta[data.row.index]) {
        const meta = groupedMeta[data.row.index];
        data.cell.styles.fillColor =
          meta.teamGroupIndex % 2 === 0 ? [255, 255, 255] : [244, 247, 253];
        if (!meta.isFirstInGroup && data.column.index === 0) {
          data.cell.styles.textColor = [148, 163, 184];
          data.cell.styles.fontStyle = 'normal';
        }
      }
      if (raw === 'NIL') {
        data.cell.styles.textColor = [148, 163, 184];
        data.cell.styles.fontStyle = 'italic';
      } else if (raw === 'Selected') {
        data.cell.styles.textColor = [5, 150, 105];
        data.cell.styles.fontStyle = 'bold';
      } else if (raw === 'Not Selected' || raw === 'Rejected' || raw === 'Withdrawn') {
        data.cell.styles.textColor = [185, 28, 28];
      }
    },
    didDrawCell: (data) => {
      if (data.section !== 'body' || !groupedMeta) return;
      const meta = groupedMeta[data.row.index];
      if (!meta || !meta.isLastInGroup) return;
      const { doc: pdfDoc, cell } = data;
      pdfDoc.setDrawColor(148, 163, 184);
      pdfDoc.setLineWidth(0.8);
      pdfDoc.line(
        cell.x,
        cell.y + cell.height,
        cell.x + cell.width,
        cell.y + cell.height
      );
    },
  });

  return getLastAutoTableY(doc, tableStartY + 40);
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

function buildGroupedR1CriterionPdfData(params: {
  items: Array<{
    prefixLabel?: string;
    team: Team;
    officialScore: number | null;
    statusLabel?: string;
  }>;
  judges: Judge[];
  evaluations: EvaluationRecord[];
  includePrefixCol?: boolean;
  includeStatusCol?: boolean;
}) {
  const {
    items,
    judges,
    evaluations,
    includePrefixCol = false,
    includeStatusCol = false,
  } = params;

  const head = [
    ...(includePrefixCol ? ['Rank'] : []),
    'Team ID',
    'Team Name',
    'Chit',
    'Judge',
    'Understanding (/10)',
    'Architecture (/10)',
    'Logic (/10)',
    'Feasibility (/10)',
    'Clarity (/10)',
    'Judge (/50)',
    'R1 Avg (/50)',
    ...(includeStatusCol ? ['Status'] : []),
  ];

  const body: Array<Array<string | number>> = [];
  const meta: GroupedRowMeta[] = [];

  items.forEach((item, groupIdx) => {
    const r1OfficialText =
      item.officialScore === null ? 'Pending' : formatScore(item.officialScore);

    judges.forEach((judge, jIdx) => {
      const isFirst = jIdx === 0;
      const isLast = jIdx === judges.length - 1;
      const cells = r1JudgeCells(evaluations, item.team.id, judge);
      body.push([
        ...(includePrefixCol ? [isFirst ? item.prefixLabel ?? '—' : ''] : []),
        isFirst ? item.team.id : `${item.team.id}`,
        isFirst ? item.team.name : '',
        isFirst ? item.team.problemCode || '—' : '',
        judgeLabel(judge),
        ...cells,
        isFirst ? r1OfficialText : '',
        ...(includeStatusCol ? [isFirst ? item.statusLabel ?? '—' : ''] : []),
      ]);
      meta.push({
        teamGroupIndex: groupIdx,
        isFirstInGroup: isFirst,
        isLastInGroup: isLast,
      });
    });
  });

  // Compute exact column widths summing to ~790pt on A4 Landscape
  const columnStyles: ColStyleMap = {};
  let col = 0;
  if (includePrefixCol) {
    columnStyles[col++] = { cellWidth: 38, halign: 'center', fontStyle: 'bold' };
  }
  columnStyles[col++] = { cellWidth: 46, fontStyle: 'bold' }; // Team ID
  const nameWidth =
    includePrefixCol && includeStatusCol
      ? 100
      : includePrefixCol || includeStatusCol
      ? 122
      : 150;
  columnStyles[col++] = { cellWidth: nameWidth }; // Team Name
  columnStyles[col++] = { cellWidth: 46, halign: 'center' }; // Chit
  columnStyles[col++] = { cellWidth: 66, fontStyle: 'bold' }; // Judge
  columnStyles[col++] = { cellWidth: 74, halign: 'center' }; // Understanding
  columnStyles[col++] = { cellWidth: 72, halign: 'center' }; // Architecture
  columnStyles[col++] = { cellWidth: 58, halign: 'center' }; // Logic
  columnStyles[col++] = { cellWidth: 66, halign: 'center' }; // Feasibility
  columnStyles[col++] = { cellWidth: 58, halign: 'center' }; // Clarity
  columnStyles[col++] = { cellWidth: 56, halign: 'right', fontStyle: 'bold' }; // Judge /50
  columnStyles[col++] = { cellWidth: 58, halign: 'right', fontStyle: 'bold' }; // R1 Avg /50
  if (includeStatusCol) {
    columnStyles[col++] = { cellWidth: 62, halign: 'center' }; // Status
  }

  return { head, body, meta, columnStyles };
}

function buildGroupedR2CriterionPdfData(params: {
  items: Array<{
    rankLabel: string;
    team: Team;
    r2Score: number | null;
    finalScore: number | null;
    fallbackFinalScore?: number;
  }>;
  judges: Judge[];
  evaluations: EvaluationRecord[];
}) {
  const { items, judges, evaluations } = params;

  const head = [
    'Rank',
    'Team ID',
    'Team Name',
    'Chit',
    'Judge',
    'Implement. (/10)',
    'Orchestr. (/10)',
    'Execution (/10)',
    'Demo (/10)',
    'Innovation (/10)',
    'Judge (/50)',
    'R2 Avg (/50)',
    'Final (/100)',
  ];

  const body: Array<Array<string | number>> = [];
  const meta: GroupedRowMeta[] = [];

  items.forEach((item, groupIdx) => {
    const r2Text = item.r2Score === null ? 'Pending' : formatScore(item.r2Score);
    const finalText =
      item.finalScore === null
        ? item.fallbackFinalScore !== undefined
          ? formatScore(item.fallbackFinalScore)
          : 'Pending'
        : formatScore(item.finalScore);

    judges.forEach((judge, jIdx) => {
      const isFirst = jIdx === 0;
      const isLast = jIdx === judges.length - 1;
      const cells = r2JudgeCells(evaluations, item.team.id, judge);
      body.push([
        isFirst ? item.rankLabel : '',
        item.team.id,
        isFirst ? item.team.name : '',
        isFirst ? item.team.problemCode || '—' : '',
        judgeLabel(judge),
        ...cells,
        isFirst ? r2Text : '',
        isFirst ? finalText : '',
      ]);
      meta.push({
        teamGroupIndex: groupIdx,
        isFirstInGroup: isFirst,
        isLastInGroup: isLast,
      });
    });
  });

  // Total width = 790pt across 13 columns
  const columnStyles: ColStyleMap = {
    0: { cellWidth: 40, halign: 'center', fontStyle: 'bold' },
    1: { cellWidth: 46, fontStyle: 'bold' },
    2: { cellWidth: 120 },
    3: { cellWidth: 44, halign: 'center' },
    4: { cellWidth: 66, fontStyle: 'bold' },
    5: { cellWidth: 66, halign: 'center' },
    6: { cellWidth: 64, halign: 'center' },
    7: { cellWidth: 64, halign: 'center' },
    8: { cellWidth: 54, halign: 'center' },
    9: { cellWidth: 64, halign: 'center' },
    10: { cellWidth: 56, halign: 'right', fontStyle: 'bold' },
    11: { cellWidth: 54, halign: 'right', fontStyle: 'bold' },
    12: { cellWidth: 52, halign: 'right', fontStyle: 'bold' },
  };

  return { head, body, meta, columnStyles };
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
    'Contact Details',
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
    formatTeamContactsText(row.team),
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
      ? `${rows.length} Teams · ${r1Judges.length} Active Judge(s) · ${filterNote}`
      : `${rows.length} Registered Teams · ${r1Judges.length} Active Judge(s)`;
    const { doc, startY } = createA4LandscapePdf('All Teams Master Report', subtitle);

    const shortlistedCount = rows.filter((r) => r.team.shortlisted).length;
    const r1ScoredCount = rows.filter((r) => r.r1Score !== null).length;

    let y = drawPdfKpiStrip(
      doc,
      [
        { label: 'Teams Shown', value: `${rows.length}`, accent: 'indigo' },
        { label: 'Active Judges', value: `${r1Judges.length} (${r1Judges.map(judgeLabel).join(', ')})`, accent: 'slate' },
        { label: 'Round 1 Scored', value: `${r1ScoredCount} / ${rows.length}`, accent: 'green' },
        { label: 'Shortlisted (R2)', value: `${shortlistedCount}`, accent: 'indigo' },
      ],
      startY
    );

    const pdfSummaryHead = [
      'Rank',
      'Team ID',
      'Team Name',
      'Member Names',
      'Contact Details',
      'Department',
      'College',
      'Chit',
      'R1 (/50)',
      'R1 Status',
      'R2 (/50)',
      'Final (/100)',
    ];
    const pdfSummaryBody = rows.map((row) => [
      row.finalRank ? formatOrdinalRank(row.finalRank) : '—',
      row.team.id,
      row.team.name,
      row.team.members.join(', ') || '—',
      formatTeamContactsText(row.team, '\n'),
      row.team.departmentName || '—',
      row.team.collegeName || '—',
      row.team.problemCode || '—',
      row.r1Score === null ? 'Pending' : formatScore(row.r1Score),
      row.r1Status,
      row.r2Score === null ? (row.team.shortlisted ? 'Pending' : 'NIL') : formatScore(row.r2Score),
      row.finalScore === null ? 'Pending' : formatScore(row.finalScore),
    ]);

    y = drawA4Table({
      doc,
      title: '1. All Teams Roster & Final Standings',
      sectionNote: 'Complete team directory with student contact details, progression status, and official averaged totals.',
      head: pdfSummaryHead,
      body: pdfSummaryBody,
      startY: y,
      fontSize: 7.2,
      columnStyles: {
        0: { cellWidth: 32, halign: 'center', fontStyle: 'bold' },
        1: { cellWidth: 40, fontStyle: 'bold' },
        2: { cellWidth: 82 },
        3: { cellWidth: 92 },
        4: { cellWidth: 146 },
        5: { cellWidth: 62 },
        6: { cellWidth: 92 },
        7: { cellWidth: 40, halign: 'center' },
        8: { cellWidth: 42, halign: 'right' },
        9: { cellWidth: 56, halign: 'center' },
        10: { cellWidth: 42, halign: 'right' },
        11: { cellWidth: 48, halign: 'right', fontStyle: 'bold' },
      },
    });

    if (rows.length > 0 && r1Judges.length > 0) {
      const r1Grouped = buildGroupedR1CriterionPdfData({
        items: rows.map((r) => ({
          team: r.team,
          officialScore: r.r1Score,
          statusLabel: r.r1Status,
        })),
        judges: r1Judges,
        evaluations,
        includeStatusCol: true,
      });

      y = drawA4Table({
        doc,
        title: '2. Round 1 Criterion-Wise Judge Marks',
        sectionNote: 'Grouped by team across active judges · NIL indicates judge did not submit.',
        head: r1Grouped.head,
        body: r1Grouped.body,
        startY: y,
        fontSize: 7.5,
        columnStyles: r1Grouped.columnStyles,
        groupedMeta: r1Grouped.meta,
        startOnNewPage: true,
      });
    }

    const r2Items = rows.filter((r) => r.team.shortlisted);
    if (r2Items.length > 0 && r2Judges.length > 0) {
      const r2Grouped = buildGroupedR2CriterionPdfData({
        items: r2Items.map((r) => ({
          rankLabel: r.finalRank ? formatOrdinalRank(r.finalRank) : '—',
          team: r.team,
          r2Score: r.r2Score,
          finalScore: r.finalScore,
        })),
        judges: r2Judges,
        evaluations,
      });
      drawA4Table({
        doc,
        title: '3. Round 2 Criterion-Wise Judge Marks (Shortlisted Finalists)',
        sectionNote: 'Grouped by team across active judges · NIL indicates judge did not submit.',
        head: r2Grouped.head,
        body: r2Grouped.body,
        startY: y,
        fontSize: 7.4,
        columnStyles: r2Grouped.columnStyles,
        groupedMeta: r2Grouped.meta,
        startOnNewPage: true,
      });
    }

    finalizeA4PdfPages(doc, 'All Teams Master Report', subtitle);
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

  const teamSummaries = orderedTeams.map((team) => {
    const r1 = getTeamRound1Summary(team, activeJudges, evaluations);
    const qualStatus =
      team.registrationStatus === 'Withdrawn'
        ? 'Withdrawn'
        : team.reviewStatus === 'rejected'
        ? 'Rejected'
        : getRound1QualificationLabel(team, eventState);
    return { team, r1, qualStatus };
  });

  const rows = teamSummaries.map(({ team, r1, qualStatus }) => [
    team.id,
    team.name,
    team.members.join(', ') || '—',
    team.departmentName || '—',
    team.collegeName || '—',
    team.problemCode || '—',
    ...r1Judges.flatMap((j) => r1JudgeCells(evaluations, team.id, j)),
    r1.officialScore === null ? 'Pending' : formatScore(r1.officialScore),
    qualStatus,
  ]);

  const downloadExcel = () => {
    const wb = XLSX.utils.book_new();
    addSheetFromRows(wb, 'Round 1 Master Report', [headers, ...rows]);
    saveWorkbookAsExcel(wb, 'agentops_round1_master_report.xlsx');
  };

  const downloadPdf = () => {
    const subtitle = `${orderedTeams.length} Registered Teams · ${r1Judges.length} Active Judge(s) · THINK-2-FLOW (50 Marks)`;
    const { doc, startY } = createA4LandscapePdf(
      'Round 1 Master Evaluation Report',
      subtitle
    );

    const evaluatedCount = teamSummaries.filter((t) => t.r1.officialScore !== null).length;
    const selectedCount = teamSummaries.filter((t) => t.qualStatus === 'Selected').length;

    let y = drawPdfKpiStrip(
      doc,
      [
        { label: 'Total Teams', value: `${orderedTeams.length}`, accent: 'indigo' },
        { label: 'Active Judges', value: `${r1Judges.length} (${r1Judges.map(judgeLabel).join(', ')})`, accent: 'slate' },
        { label: 'Teams Evaluated', value: `${evaluatedCount} / ${orderedTeams.length}`, accent: 'green' },
        { label: 'Round 1 Status', value: selectedCount > 0 ? `${selectedCount} Selected` : eventState.round1Status === 'completed' ? 'Completed & Locked' : 'In Progress', accent: 'indigo' },
      ],
      startY
    );

    // Section 1: Wide Summary Matrix fits cleanly on A4 Landscape
    const judgeColWidth = r1Judges.length <= 1 ? 66 : r1Judges.length === 2 ? 52 : 44;
    const judgeTotalWidth = r1Judges.length * judgeColWidth;
    const extraForText = Math.max(0, 132 - judgeTotalWidth);

    const summaryHead = [
      'Team ID',
      'Team Name',
      'Member Names',
      'Department',
      'College',
      'Chit',
      ...r1Judges.map((j) => `${judgeLabel(j)} (/50)`),
      'R1 Avg (/50)',
      'Status',
    ];
    const summaryBody = teamSummaries.map(({ team, r1, qualStatus }) => [
      team.id,
      team.name,
      team.members.join(', ') || '—',
      team.departmentName || '—',
      team.collegeName || '—',
      team.problemCode || '—',
      ...r1Judges.map((j) => r1JudgeTotalCell(evaluations, team.id, j)),
      r1.officialScore === null ? 'Pending' : formatScore(r1.officialScore),
      qualStatus,
    ]);

    const summaryStyles: ColStyleMap = {
      0: { cellWidth: 46, fontStyle: 'bold' },
      1: { cellWidth: 108 + Math.round(extraForText * 0.25) },
      2: { cellWidth: 122 + Math.round(extraForText * 0.35) },
      3: { cellWidth: 74 + Math.round(extraForText * 0.15) },
      4: { cellWidth: 118 + Math.round(extraForText * 0.25) },
      5: { cellWidth: 46, halign: 'center' },
    };
    r1Judges.forEach((_, idx) => {
      summaryStyles[6 + idx] = { cellWidth: judgeColWidth, halign: 'right' };
    });
    summaryStyles[6 + r1Judges.length] = { cellWidth: 56, halign: 'right', fontStyle: 'bold' };
    summaryStyles[7 + r1Judges.length] = { cellWidth: 66, halign: 'center' };

    y = drawA4Table({
      doc,
      title: '1. Round 1 Official Score Sheet & Qualification Summary',
      sectionNote: 'Individual active judge totals alongside official averaged Round 1 marks (out of 50).',
      head: summaryHead,
      body: summaryBody,
      startY: y,
      fontSize: 7.7,
      columnStyles: summaryStyles,
    });

    if (r1Judges.length > 0) {
      const grouped = buildGroupedR1CriterionPdfData({
        items: teamSummaries.map(({ team, r1, qualStatus }) => ({
          team,
          officialScore: r1.officialScore,
          statusLabel: qualStatus,
        })),
        judges: r1Judges,
        evaluations,
        includeStatusCol: true,
      });

      drawA4Table({
        doc,
        title: '2. Round 1 Criterion-Wise Breakdown by Active Judge',
        sectionNote: 'Understanding (/10), Architecture (/10), Logic (/10), Feasibility (/10), Clarity (/10). NIL = Not Submitted.',
        head: grouped.head,
        body: grouped.body,
        startY: y,
        fontSize: 7.5,
        columnStyles: grouped.columnStyles,
        groupedMeta: grouped.meta,
        startOnNewPage: true,
      });
    }

    finalizeA4PdfPages(doc, 'Round 1 Master Evaluation Report', subtitle);
    savePdfDoc(doc, 'agentops_round1_master_report.pdf');
  };

  return { downloadExcel, downloadPdf };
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
      ? 'Round 2 Live'
      : 'Ready for Round 2';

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
    const subtitle = `${shortlisted.length} Advancing Teams · ${r1Judges.length} Active Judge(s) · Advancing to Round 2 (AGENTXEC)`;
    const { doc, startY } = createA4LandscapePdf(
      'Shortlisted Teams Report',
      subtitle
    );

    const topSeedScore =
      shortlisted[0]?.r1.officialScore !== null && shortlisted[0]?.r1.officialScore !== undefined
        ? `${formatScore(shortlisted[0].r1.officialScore)} / 50 (${shortlisted[0].team.id})`
        : '—';

    let y = drawPdfKpiStrip(
      doc,
      [
        { label: 'Advancing Teams', value: `${shortlisted.length}`, accent: 'green' },
        { label: 'Active Judges', value: `${r1Judges.length} (${r1Judges.map(judgeLabel).join(', ')})`, accent: 'indigo' },
        { label: 'Highest R1 Seed', value: topSeedScore, accent: 'indigo' },
        { label: 'Next Stage', value: readinessLabel, accent: 'slate' },
      ],
      startY
    );

    const judgeColWidth = r1Judges.length <= 1 ? 62 : r1Judges.length === 2 ? 48 : 40;
    const judgeTotalWidth = r1Judges.length * judgeColWidth;
    const extra = Math.max(0, 120 - judgeTotalWidth);

    const summaryHead = [
      'Seed',
      'Team ID',
      'Team Name',
      'Member Names',
      'Department',
      'College',
      'Chit',
      'Type',
      ...r1Judges.map((j) => `${judgeLabel(j)} (/50)`),
      'R1 Avg (/50)',
      'Round 2 Status',
    ];
    const summaryBody = shortlisted.map(({ team, r1 }, idx) => [
      formatOrdinalRank(idx + 1),
      team.id,
      team.name,
      team.members.join(', ') || '—',
      team.departmentName || '—',
      team.collegeName || '—',
      team.problemCode || '—',
      team.applicationType === 'on_spot' ? 'On-Spot' : 'Online',
      ...r1Judges.map((j) => r1JudgeTotalCell(evaluations, team.id, j)),
      r1.officialScore === null ? 'Pending' : formatScore(r1.officialScore),
      readinessLabel,
    ]);

    const summaryStyles: ColStyleMap = {
      0: { cellWidth: 34, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 44, fontStyle: 'bold' },
      2: { cellWidth: 98 + Math.round(extra * 0.25) },
      3: { cellWidth: 112 + Math.round(extra * 0.35) },
      4: { cellWidth: 68 + Math.round(extra * 0.15) },
      5: { cellWidth: 106 + Math.round(extra * 0.25) },
      6: { cellWidth: 42, halign: 'center' },
      7: { cellWidth: 46, halign: 'center' },
    };
    r1Judges.forEach((_, idx) => {
      summaryStyles[8 + idx] = { cellWidth: judgeColWidth, halign: 'right' };
    });
    summaryStyles[8 + r1Judges.length] = { cellWidth: 52, halign: 'right', fontStyle: 'bold' };
    summaryStyles[9 + r1Judges.length] = { cellWidth: 66, halign: 'center' };

    y = drawA4Table({
      doc,
      title: '1. Advancing Shortlist Roster & Seed Rankings',
      sectionNote: 'Sorted by official Round 1 averaged score descending.',
      head: summaryHead,
      body: summaryBody,
      startY: y,
      fontSize: 7.5,
      columnStyles: summaryStyles,
    });

    if (shortlisted.length > 0 && r1Judges.length > 0) {
      const grouped = buildGroupedR1CriterionPdfData({
        items: shortlisted.map(({ team, r1 }, idx) => ({
          prefixLabel: formatOrdinalRank(idx + 1),
          team,
          officialScore: r1.officialScore,
        })),
        judges: r1Judges,
        evaluations,
        includePrefixCol: true,
        includeStatusCol: false,
      });

      drawA4Table({
        doc,
        title: '2. Shortlisted Teams — Round 1 Criterion-Wise Judge Breakdown',
        sectionNote: 'Detailed rubric marks across active judges for advancing finalists.',
        head: grouped.head,
        body: grouped.body,
        startY: y,
        fontSize: 7.5,
        columnStyles: grouped.columnStyles,
        groupedMeta: grouped.meta,
        startOnNewPage: true,
      });
    }

    finalizeA4PdfPages(doc, 'Shortlisted Teams Report', subtitle);
    savePdfDoc(doc, 'agentops_shortlisted_teams_report.pdf');
  };

  return { downloadExcel, downloadPdf };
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

function buildCompactPodiumTableData(rankedRows: RankedFinalistRow[]) {
  const head = [
    'Rank',
    'Team ID',
    'Team Name',
    'Member Names',
    'Department',
    'College',
    'Chit',
    'Round 1 (/50)',
    'Round 2 (/50)',
    'Final Total (/100)',
  ];
  const body = rankedRows.map((row) => [
    formatOrdinalRank(row.rank),
    row.team.id,
    row.team.name,
    row.team.members.join(', ') || '—',
    row.team.departmentName || '—',
    row.team.collegeName || '—',
    row.team.problemCode || '—',
    row.summary.r1.officialScore === null
      ? 'Pending'
      : formatScore(row.summary.r1.officialScore),
    row.summary.r2.officialScore === null
      ? 'Pending'
      : formatScore(row.summary.r2.officialScore),
    row.summary.combinedScore === null
      ? formatScore(row.summary.displaySortScore)
      : formatScore(row.summary.combinedScore),
  ]);
  // Sum = 772pt <= 793pt
  const columnStyles: ColStyleMap = {
    0: { cellWidth: 44, halign: 'center', fontStyle: 'bold' },
    1: { cellWidth: 48, fontStyle: 'bold' },
    2: { cellWidth: 112 },
    3: { cellWidth: 128 },
    4: { cellWidth: 78 },
    5: { cellWidth: 124 },
    6: { cellWidth: 48, halign: 'center' },
    7: { cellWidth: 62, halign: 'right' },
    8: { cellWidth: 62, halign: 'right' },
    9: { cellWidth: 66, halign: 'right', fontStyle: 'bold' },
  };
  return { head, body, columnStyles };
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
      ? 'Admin Finalized Rank Order'
      : 'Combined Final Score Order';
    const subtitle = `${rankedRows.length} Finalists · ${rankingModeNote} · ${tables.r2Judges.length} Active Judge(s)`;
    const { doc, startY } = createA4LandscapePdf(
      'Final Winners & Podium Report',
      subtitle
    );

    let y = drawPodiumHighlightStrip(doc, rankedRows, startY);
    const podiumTable = buildCompactPodiumTableData(rankedRows);

    y = drawA4Table({
      doc,
      title: '1. Official Final Winners & Combined Standings',
      sectionNote: 'Combined Round 1 (50) + Round 2 (50) = 100 Total Marks.',
      head: podiumTable.head,
      body: podiumTable.body,
      startY: y,
      fontSize: 7.8,
      columnStyles: podiumTable.columnStyles,
    });

    if (rankedRows.length > 0 && tables.r1Judges.length > 0) {
      const r1Grouped = buildGroupedR1CriterionPdfData({
        items: rankedRows.map((row) => ({
          prefixLabel: formatOrdinalRank(row.rank),
          team: row.team,
          officialScore: row.summary.r1.officialScore,
        })),
        judges: tables.r1Judges,
        evaluations,
        includePrefixCol: true,
        includeStatusCol: false,
      });

      y = drawA4Table({
        doc,
        title: '2. Round 1 Criterion-Wise Breakdown (Final Rank Order)',
        sectionNote: 'THINK-2-FLOW criteria marks across active judges.',
        head: r1Grouped.head,
        body: r1Grouped.body,
        startY: y,
        fontSize: 7.5,
        columnStyles: r1Grouped.columnStyles,
        groupedMeta: r1Grouped.meta,
        startOnNewPage: true,
      });
    }

    if (rankedRows.length > 0 && tables.r2Judges.length > 0) {
      const r2Grouped = buildGroupedR2CriterionPdfData({
        items: rankedRows.map((row) => ({
          rankLabel: formatOrdinalRank(row.rank),
          team: row.team,
          r2Score: row.summary.r2.officialScore,
          finalScore: row.summary.combinedScore,
          fallbackFinalScore: row.summary.displaySortScore,
        })),
        judges: tables.r2Judges,
        evaluations,
      });

      drawA4Table({
        doc,
        title: '3. Round 2 Criterion-Wise Breakdown (Final Rank Order)',
        sectionNote: 'AGENTXEC criteria marks across active judges with combined final score.',
        head: r2Grouped.head,
        body: r2Grouped.body,
        startY: y,
        fontSize: 7.4,
        columnStyles: r2Grouped.columnStyles,
        groupedMeta: r2Grouped.meta,
        startOnNewPage: true,
      });
    }

    finalizeA4PdfPages(doc, 'Final Winners & Podium Report', subtitle);
    savePdfDoc(doc, 'agentops_final_winners_podium_report.pdf');
  };

  return { downloadExcel, downloadPdf };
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
    'Rank',
    'Team ID',
    'Team Name',
    'Member Names',
    'Department',
    'College',
    'Chit',
    'R1 (/50)',
    'R1 Status',
    'R2 (/50)',
    'Final (/100)',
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
      ? 'Finalized Manual Rank Order'
      : 'Combined Final Score Order';
    const subtitle = `${rankedRows.length} Round 2 Finalists · ${allTeamsOrdered.length} Total Teams · ${rankingModeNote}`;
    const { doc, startY } = createA4LandscapePdf(
      'Complete Event Master Archive',
      subtitle
    );

    let y = drawPodiumHighlightStrip(doc, rankedRows, startY);
    const podiumTable = buildCompactPodiumTableData(rankedRows);

    y = drawA4Table({
      doc,
      title: '1. Round 2 Finalists — Official Podium & Combined Standings',
      sectionNote: 'Final combined ranking across THINK-2-FLOW (50) and AGENTXEC (50).',
      head: podiumTable.head,
      body: podiumTable.body,
      startY: y,
      fontSize: 7.8,
      columnStyles: podiumTable.columnStyles,
    });

    if (rankedRows.length > 0 && tables.r1Judges.length > 0) {
      const r1Grouped = buildGroupedR1CriterionPdfData({
        items: rankedRows.map((row) => ({
          prefixLabel: formatOrdinalRank(row.rank),
          team: row.team,
          officialScore: row.summary.r1.officialScore,
        })),
        judges: tables.r1Judges,
        evaluations,
        includePrefixCol: true,
        includeStatusCol: false,
      });

      y = drawA4Table({
        doc,
        title: '2. Round 1 Criterion-Wise Judge Marks (Finalized Ranking Order)',
        sectionNote: 'THINK-2-FLOW rubric scores across active judges.',
        head: r1Grouped.head,
        body: r1Grouped.body,
        startY: y,
        fontSize: 7.5,
        columnStyles: r1Grouped.columnStyles,
        groupedMeta: r1Grouped.meta,
        startOnNewPage: true,
      });
    }

    if (rankedRows.length > 0 && tables.r2Judges.length > 0) {
      const r2Grouped = buildGroupedR2CriterionPdfData({
        items: rankedRows.map((row) => ({
          rankLabel: formatOrdinalRank(row.rank),
          team: row.team,
          r2Score: row.summary.r2.officialScore,
          finalScore: row.summary.combinedScore,
          fallbackFinalScore: row.summary.displaySortScore,
        })),
        judges: tables.r2Judges,
        evaluations,
      });

      y = drawA4Table({
        doc,
        title: '3. Round 2 Criterion-Wise Judge Marks (Finalized Ranking Order)',
        sectionNote: 'AGENTXEC rubric scores across active judges.',
        head: r2Grouped.head,
        body: r2Grouped.body,
        startY: y,
        fontSize: 7.4,
        columnStyles: r2Grouped.columnStyles,
        groupedMeta: r2Grouped.meta,
        startOnNewPage: true,
      });
    }

    drawA4Table({
      doc,
      title: '4. Complete Hackathon Roster (All Registered Teams)',
      sectionNote: 'Every registered squad including non-advancing Round 1 participants.',
      head: allOverviewHead,
      body: allOverviewBody,
      startY: y,
      fontSize: 7.6,
      columnStyles: {
        0: { cellWidth: 38, halign: 'center', fontStyle: 'bold' },
        1: { cellWidth: 46, fontStyle: 'bold' },
        2: { cellWidth: 108 },
        3: { cellWidth: 124 },
        4: { cellWidth: 76 },
        5: { cellWidth: 120 },
        6: { cellWidth: 46, halign: 'center' },
        7: { cellWidth: 48, halign: 'right' },
        8: { cellWidth: 66, halign: 'center' },
        9: { cellWidth: 48, halign: 'right' },
        10: { cellWidth: 58, halign: 'right', fontStyle: 'bold' },
      },
      startOnNewPage: true,
    });

    finalizeA4PdfPages(doc, 'Complete Event Master Archive', subtitle);
    savePdfDoc(doc, 'agentops_complete_event_master_archive.pdf');
  };

  return { downloadExcel, downloadPdf };
}
