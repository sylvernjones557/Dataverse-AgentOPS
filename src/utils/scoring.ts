import {
  EvaluationRecord,
  EventPublicConfig,
  EventState,
  JUDGE_IDS,
  Judge,
  JudgeId,
  JudgePresence,
  Round1Scores,
  Round2Scores,
  Round2ScoringMode,
  Team,
} from '../types/evaluation';
import { isTeamEligible } from './teamEligibility';

export function sumRound1(scores: Round1Scores): number {
  const total =
    scores.understanding +
    scores.architecture +
    scores.logic +
    scores.feasibility +
    scores.clarity;
  return Math.round(total * 10) / 10;
}

export function sumRound2(scores: Round2Scores): number {
  const total =
    scores.implementation +
    scores.orchestration +
    scores.effectiveness +
    scores.execution +
    scores.demo +
    scores.innovation;
  return Math.round(total * 10) / 10;
}

export function formatScore(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function formatPercent(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

export function clampScore(value: number, max: number): number {
  if (Number.isNaN(value)) return 0;
  if (value < 0) return 0;
  if (value > max) return max;
  return Math.round(value * 2) / 2;
}

export function compareTeamIds(a: string, b: string): number {
  const numA = parseInt(a.replace(/\D+/g, ''), 10);
  const numB = parseInt(b.replace(/\D+/g, ''), 10);
  if (!Number.isNaN(numA) && !Number.isNaN(numB) && numA !== numB) {
    return numA - numB;
  }
  return a.localeCompare(b);
}

export function parseTeamNumber(teamId: string): number | null {
  const match = /^AG-([0-9]+)$/i.exec(teamId.trim());
  if (!match) return null;
  const n = Number.parseInt(match[1], 10);
  return Number.isFinite(n) && n >= 1 ? n : null;
}

export function formatTeamId(num: number): string {
  const safeNum = Math.max(1, Math.floor(num));
  return `AG-${String(safeNum).padStart(2, '0')}`;
}

export function getUsedTeamNumbers(teams: Array<{ id: string }>): Set<number> {
  const used = new Set<number>();
  for (const t of teams) {
    const n = parseTeamNumber(t.id);
    if (n !== null) used.add(n);
  }
  return used;
}

export function getLowestAvailableTeamNumber(teams: Array<{ id: string }>): number {
  const used = getUsedTeamNumbers(teams);
  let candidate = 1;
  while (used.has(candidate)) {
    candidate += 1;
  }
  return candidate;
}

export function getMissingTeamIds(teams: Array<{ id: string }>): string[] {
  const used = getUsedTeamNumbers(teams);
  if (used.size === 0) return [];
  const maxNum = Math.max(...Array.from(used));
  const missing: string[] = [];
  for (let n = 1; n < maxNum; n += 1) {
    if (!used.has(n)) {
      missing.push(formatTeamId(n));
    }
  }
  return missing;
}

export function getTeamInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'AG';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function getJudgeDisplayShortName(
  judgeId: JudgeId,
  judges: Judge[],
  fallbackShortName?: string
): string {
  const found = judges.find((j) => j.id === judgeId);
  if (found?.shortName) return found.shortName;
  if (fallbackShortName) return fallbackShortName;
  const seatNum = judgeId.replace('j', '');
  return `Judge ${seatNum}`;
}

function toEpochMs(ts: unknown): number | null {
  if (!ts) return null;
  if (typeof ts === 'number') return ts;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (typeof ts === 'object' && ts !== null) {
    const maybe = ts as { toMillis?: () => number; seconds?: number };
    if (typeof maybe.toMillis === 'function') return maybe.toMillis();
    if (typeof maybe.seconds === 'number') return maybe.seconds * 1000;
  }
  return null;
}

const PRESENCE_TTL_MS = 180_000;
export const ADMIN_SESSION_TTL_MS = 120_000;

export function isAdminCurrentlyOnline(
  publicConfig: Pick<EventPublicConfig, 'adminSessionActive' | 'adminLastHeartbeatAtIso'>,
  nowMs: number = Date.now()
): boolean {
  if (publicConfig.adminSessionActive !== true) return false;
  const iso = publicConfig.adminLastHeartbeatAtIso?.trim();
  if (!iso) return false;
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return false;
  return nowMs - parsed <= ADMIN_SESSION_TTL_MS;
}

export function isPresenceLive(
  presence: JudgePresence,
  nowMs: number = Date.now()
): boolean {
  if (!presence.active || !presence.activeTeamId) return false;
  const updatedMs = toEpochMs(presence.updatedAt);
  // Pending serverTimestamp resolves locally as null briefly on creation; treat as live
  if (updatedMs === null) return true;
  return nowMs - updatedMs <= PRESENCE_TTL_MS;
}

const JUDGE_ONLINE_TTL_MS = 120_000;

export function isJudgeOnline(
  presence: JudgePresence,
  nowMs: number = Date.now()
): boolean {
  if (!presence.judgeEmail) return false;
  const updatedMs = toEpochMs(presence.updatedAt);
  if (updatedMs === null) return true;
  return nowMs - updatedMs <= JUDGE_ONLINE_TTL_MS;
}

export interface TeamRound1Summary {
  expectedJudgeIds: JudgeId[];
  judgeRecords: EvaluationRecord[]; // All Round 1 records created for this team (1, 2, or 3)
  submittedRecords: EvaluationRecord[];
  draftRecords: EvaluationRecord[];
  officialScore: number | null; // Average of submitted evaluations (1, 2, or 3 judges)
  isComplete: boolean; // True when at least 1 judge has submitted in open random Round 1
  statusLabel: 'Evaluated' | 'Draft' | 'Pending';
}

export function getExpectedRound1JudgeIds(
  team: Team,
  activeJudges: Judge[]
): JudgeId[] {
  if (!isTeamEligible(team)) return [];
  return activeJudges.map((j) => j.id);
}

export function getTeamRound1Summary(
  team: Team,
  activeJudges: Judge[],
  evaluations: EvaluationRecord[]
): TeamRound1Summary {
  const expectedJudgeIds = getExpectedRound1JudgeIds(team, activeJudges);
  const activeIds = new Set(activeJudges.map((j) => j.id));
  const judgeRecords = evaluations
    .filter(
      (e) =>
        e.round === 'round1' &&
        e.teamId === team.id &&
        (activeIds.size === 0 || activeIds.has(e.judgeId))
    )
    .sort((a, b) => JUDGE_IDS.indexOf(a.judgeId) - JUDGE_IDS.indexOf(b.judgeId));

  const submittedRecords = judgeRecords.filter((e) => e.status === 'Submitted');
  const draftRecords = judgeRecords.filter((e) => e.status === 'Draft');

  const isComplete = submittedRecords.length >= 1;

  let officialScore: number | null = null;
  if (submittedRecords.length > 0) {
    const sum = submittedRecords.reduce((acc, r) => acc + r.total, 0);
    officialScore = Math.round((sum / submittedRecords.length) * 10) / 10;
  }

  let statusLabel: 'Evaluated' | 'Draft' | 'Pending' = 'Pending';
  if (isComplete) {
    statusLabel = 'Evaluated';
  } else if (draftRecords.length > 0) {
    statusLabel = 'Draft';
  }

  return {
    expectedJudgeIds,
    judgeRecords,
    submittedRecords,
    draftRecords,
    officialScore,
    isComplete,
    statusLabel,
  };
}

export interface TeamRound2Summary {
  expectedJudgeIds: JudgeId[];
  judgeRecords: EvaluationRecord[];
  submittedRecords: EvaluationRecord[];
  draftRecords: EvaluationRecord[];
  officialScore: number | null;
  isComplete: boolean;
  scoringModeUsed: Round2ScoringMode;
  statusLabel: 'Evaluated' | 'Partial' | 'Draft' | 'Pending';
}

export function getExpectedRound2JudgeIds(
  eventState: EventState,
  activeJudges: Judge[]
): JudgeId[] {
  const activeIds = activeJudges.map((j) => j.id);
  if (eventState.round2ScoringMode === 'single_judge_exception') {
    const excId = eventState.round2ExceptionJudgeId as JudgeId;
    if (excId && activeIds.includes(excId)) {
      return [excId];
    }
    return activeIds.length > 0 ? [activeIds[0]] : [];
  }
  return activeIds;
}

export function getTeamRound2Summary(
  team: Team,
  eventState: EventState,
  activeJudges: Judge[],
  evaluations: EvaluationRecord[]
): TeamRound2Summary {
  const expectedJudgeIds = getExpectedRound2JudgeIds(eventState, activeJudges);
  const activeIds = new Set(activeJudges.map((j) => j.id));
  const judgeRecords = evaluations
    .filter(
      (e) =>
        e.round === 'round2' &&
        e.teamId === team.id &&
        (activeIds.size === 0 || activeIds.has(e.judgeId)) &&
        (eventState.round2ScoringMode !== 'single_judge_exception' ||
          expectedJudgeIds.includes(e.judgeId))
    )
    .sort((a, b) => JUDGE_IDS.indexOf(a.judgeId) - JUDGE_IDS.indexOf(b.judgeId));

  const submittedRecords = judgeRecords.filter((e) => e.status === 'Submitted');
  const draftRecords = judgeRecords.filter((e) => e.status === 'Draft');

  const isComplete = submittedRecords.length >= 1;

  let officialScore: number | null = null;
  if (eventState.round2ScoringMode === 'single_judge_exception') {
    if (submittedRecords.length >= 1) {
      officialScore = Math.round(submittedRecords[0].total * 10) / 10;
    }
  } else if (submittedRecords.length > 0) {
    const sum = submittedRecords.reduce((acc, r) => acc + r.total, 0);
    officialScore = Math.round((sum / submittedRecords.length) * 10) / 10;
  }

  let statusLabel: 'Evaluated' | 'Partial' | 'Draft' | 'Pending' = 'Pending';
  if (isComplete) {
    statusLabel = 'Evaluated';
  } else if (draftRecords.length > 0) {
    statusLabel = 'Draft';
  }

  return {
    expectedJudgeIds,
    judgeRecords,
    submittedRecords,
    draftRecords,
    officialScore,
    isComplete,
    scoringModeUsed: eventState.round2ScoringMode,
    statusLabel,
  };
}

export interface TeamFinalSummary {
  r1: TeamRound1Summary;
  r2: TeamRound2Summary;
  combinedScore: number | null;
  displaySortScore: number;
}

export function getTeamFinalSummary(
  team: Team,
  eventState: EventState,
  activeJudges: Judge[],
  evaluations: EvaluationRecord[]
): TeamFinalSummary {
  const r1 = getTeamRound1Summary(team, activeJudges, evaluations);
  const r2 = getTeamRound2Summary(team, eventState, activeJudges, evaluations);
  const combinedScore =
    r1.officialScore !== null && r2.officialScore !== null
      ? Math.round((r1.officialScore + r2.officialScore) * 10) / 10
      : null;
  const displaySortScore =
    (r1.officialScore ?? 0) + (r2.officialScore ?? 0);

  return { r1, r2, combinedScore, displaySortScore };
}

export interface RankedFinalistRow {
  team: Team;
  summary: TeamFinalSummary;
  rank: number;
  isManuallyOrdered: boolean;
}

export function sortFinalistsWithManualOrder(
  teams: Team[],
  eventState: EventState,
  activeJudges: Judge[],
  evaluations: EvaluationRecord[],
  overrideOrderIds?: string[]
): RankedFinalistRow[] {
  const shortlisted = teams.filter((t) => t.shortlisted && isTeamEligible(t));
  const manualOrder = overrideOrderIds ?? eventState.manualFinalOrder ?? [];
  const orderMap = new Map<string, number>();
  manualOrder.forEach((id, idx) => {
    if (!orderMap.has(id)) orderMap.set(id, idx);
  });
  const hasManual = orderMap.size > 0;

  const sorted = shortlisted
    .map((team) => ({
      team,
      summary: getTeamFinalSummary(team, eventState, activeJudges, evaluations),
    }))
    .sort((a, b) => {
      const idxA = orderMap.get(a.team.id);
      const idxB = orderMap.get(b.team.id);
      if (idxA !== undefined && idxB !== undefined) {
        return idxA - idxB;
      }
      if (idxA !== undefined) return -1;
      if (idxB !== undefined) return 1;

      if (a.summary.combinedScore !== null && b.summary.combinedScore === null) {
        return -1;
      }
      if (a.summary.combinedScore === null && b.summary.combinedScore !== null) {
        return 1;
      }
      const diff = b.summary.displaySortScore - a.summary.displaySortScore;
      if (diff !== 0) return diff;
      return compareTeamIds(a.team.id, b.team.id);
    });

  return sorted.map((item, idx) => ({
    ...item,
    rank: idx + 1,
    isManuallyOrdered: hasManual,
  }));
}

export function formatOrdinalRank(rank: number): string {
  const mod100 = rank % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${rank}th`;
  switch (rank % 10) {
    case 1:
      return `${rank}st`;
    case 2:
      return `${rank}nd`;
    case 3:
      return `${rank}rd`;
    default:
      return `${rank}th`;
  }
}

export interface MissingEvaluationItem {
  teamId: string;
  teamName: string;
  judgeId: string;
  judgeName: string;
}

export interface CompletionValidationResult {
  valid: boolean;
  expectedCount: number;
  submittedCount: number;
  totalJudgeSubmissions?: number;
  missing: MissingEvaluationItem[];
}

export function validateRound1Completion(
  teams: Team[],
  activeJudges: Judge[],
  evaluations: EvaluationRecord[]
): CompletionValidationResult {
  const activeTeams = teams
    .filter(isTeamEligible)
    .sort((a, b) => compareTeamIds(a.id, b.id));

  const expectedCount = activeTeams.length;
  let submittedCount = 0;
  let totalJudgeSubmissions = 0;
  const missing: MissingEvaluationItem[] = [];

  for (const team of activeTeams) {
    const summary = getTeamRound1Summary(team, activeJudges, evaluations);
    totalJudgeSubmissions += summary.submittedRecords.length;
    if (summary.submittedRecords.length >= 1) {
      submittedCount += 1;
    } else {
      missing.push({
        teamId: team.id,
        teamName: team.name,
        judgeId: 'any',
        judgeName: 'At least 1 Active Judge',
      });
    }
  }

  return {
    valid: activeTeams.length > 0 && missing.length === 0,
    expectedCount,
    submittedCount,
    totalJudgeSubmissions,
    missing,
  };
}

export function validateRound2Completion(
  teams: Team[],
  eventState: EventState,
  activeJudges: Judge[],
  evaluations: EvaluationRecord[]
): CompletionValidationResult {
  const shortlistedTeams = teams
    .filter((t) => t.shortlisted && isTeamEligible(t))
    .sort((a, b) => compareTeamIds(a.id, b.id));

  const expectedCount = shortlistedTeams.length;
  let submittedCount = 0;
  let totalJudgeSubmissions = 0;
  const missing: MissingEvaluationItem[] = [];

  if (eventState.round2ScoringMode === 'single_judge_exception') {
    const expectedIds = getExpectedRound2JudgeIds(eventState, activeJudges);
    const excId = expectedIds[0];
    const excJudge = activeJudges.find((item) => item.id === excId);
    for (const team of shortlistedTeams) {
      const rec = excId
        ? evaluations.find(
            (e) =>
              e.round === 'round2' &&
              e.teamId === team.id &&
              e.judgeId === excId &&
              e.status === 'Submitted'
          )
        : undefined;
      if (rec) {
        submittedCount += 1;
        totalJudgeSubmissions += 1;
      } else {
        missing.push({
          teamId: team.id,
          teamName: team.name,
          judgeId: excId ?? 'any',
          judgeName: excJudge?.name ?? (excId ? excId.toUpperCase() : 'Designated Judge'),
        });
      }
    }
  } else {
    for (const team of shortlistedTeams) {
      const summary = getTeamRound2Summary(team, eventState, activeJudges, evaluations);
      totalJudgeSubmissions += summary.submittedRecords.length;
      if (summary.submittedRecords.length >= 1) {
        submittedCount += 1;
      } else {
        missing.push({
          teamId: team.id,
          teamName: team.name,
          judgeId: 'any',
          judgeName: 'At least 1 Active Judge',
        });
      }
    }
  }

  return {
    valid: shortlistedTeams.length > 0 && missing.length === 0,
    expectedCount,
    submittedCount,
    totalJudgeSubmissions,
    missing,
  };
}

export function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
