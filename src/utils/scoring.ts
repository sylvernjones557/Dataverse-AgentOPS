import {
  EvaluationRecord,
  EventState,
  Judge,
  Partition,
  Round1Scores,
  Round2Scores,
  Round2ScoringMode,
  Team,
} from '../types/evaluation';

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

export function getTeamInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'AG';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export interface TeamRound1Summary {
  expectedJudgeIds: ('j1' | 'j2')[];
  judgeRecords: EvaluationRecord[];
  submittedRecords: EvaluationRecord[];
  draftRecords: EvaluationRecord[];
  officialScore: number | null; // null if not calculable yet (never treats missing as 0)
  isComplete: boolean;
  statusLabel: 'Evaluated' | 'Partial' | 'Draft' | 'Pending';
}

export function getExpectedRound1JudgeIds(
  team: Team,
  eventState: EventState,
  activeJudges: Judge[],
  partitions: Partition[]
): ('j1' | 'j2')[] {
  if (team.registrationStatus === 'Withdrawn') return [];
  const activeIds = activeJudges.map((j) => j.id);
  if (eventState.partitionMode === 'enabled') {
    const part = partitions.find((p) => p.id === team.partitionId);
    if (part && activeIds.includes(part.judgeId as 'j1' | 'j2')) {
      return [part.judgeId as 'j1' | 'j2'];
    }
    return activeIds.length > 0 ? [activeIds[0]] : [];
  }
  return activeIds;
}

export function getTeamRound1Summary(
  team: Team,
  eventState: EventState,
  activeJudges: Judge[],
  partitions: Partition[],
  evaluations: EvaluationRecord[]
): TeamRound1Summary {
  const expectedJudgeIds = getExpectedRound1JudgeIds(
    team,
    eventState,
    activeJudges,
    partitions
  );
  const judgeRecords = evaluations.filter(
    (e) =>
      e.round === 'round1' &&
      e.teamId === team.id &&
      expectedJudgeIds.includes(e.judgeId)
  );
  const submittedRecords = judgeRecords.filter((e) => e.status === 'Submitted');
  const draftRecords = judgeRecords.filter((e) => e.status === 'Draft');

  const isComplete =
    expectedJudgeIds.length > 0 && submittedRecords.length === expectedJudgeIds.length;

  let officialScore: number | null = null;
  if (submittedRecords.length > 0) {
    // Arithmetic average of submitted evaluations; missing evaluations are never treated as 0
    const sum = submittedRecords.reduce((acc, r) => acc + r.total, 0);
    officialScore = Math.round((sum / submittedRecords.length) * 10) / 10;
  }

  let statusLabel: 'Evaluated' | 'Partial' | 'Draft' | 'Pending' = 'Pending';
  if (isComplete) {
    statusLabel = 'Evaluated';
  } else if (submittedRecords.length > 0) {
    statusLabel = 'Partial';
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
  expectedJudgeIds: ('j1' | 'j2')[];
  judgeRecords: EvaluationRecord[];
  submittedRecords: EvaluationRecord[];
  draftRecords: EvaluationRecord[];
  officialScore: number | null; // null until required evaluations submitted
  isComplete: boolean;
  scoringModeUsed: Round2ScoringMode;
  statusLabel: 'Evaluated' | 'Partial' | 'Draft' | 'Pending';
}

export function getExpectedRound2JudgeIds(
  eventState: EventState,
  activeJudges: Judge[]
): ('j1' | 'j2')[] {
  const activeIds = activeJudges.map((j) => j.id);
  if (eventState.round2ScoringMode === 'single_judge_exception') {
    const excId = eventState.round2ExceptionJudgeId as 'j1' | 'j2';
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
  const judgeRecords = evaluations.filter(
    (e) =>
      e.round === 'round2' &&
      e.teamId === team.id &&
      expectedJudgeIds.includes(e.judgeId)
  );
  const submittedRecords = judgeRecords.filter((e) => e.status === 'Submitted');
  const draftRecords = judgeRecords.filter((e) => e.status === 'Draft');

  const isComplete =
    expectedJudgeIds.length > 0 && submittedRecords.length === expectedJudgeIds.length;

  let officialScore: number | null = null;
  if (eventState.round2ScoringMode === 'single_judge_exception') {
    if (submittedRecords.length >= 1) {
      officialScore = Math.round(submittedRecords[0].total * 10) / 10;
    }
  } else {
    // Normal mode: require all expected active judge submissions (both judges in 2-judge setup)
    if (isComplete) {
      const sum = submittedRecords.reduce((acc, r) => acc + r.total, 0);
      officialScore = Math.round((sum / submittedRecords.length) * 10) / 10;
    }
  }

  let statusLabel: 'Evaluated' | 'Partial' | 'Draft' | 'Pending' = 'Pending';
  if (isComplete) {
    statusLabel = 'Evaluated';
  } else if (submittedRecords.length > 0) {
    statusLabel = 'Partial';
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
  combinedScore: number | null; // null if R1 or R2 official score is missing
  displaySortScore: number;
}

export function getTeamFinalSummary(
  team: Team,
  eventState: EventState,
  activeJudges: Judge[],
  partitions: Partition[],
  evaluations: EvaluationRecord[]
): TeamFinalSummary {
  const r1 = getTeamRound1Summary(team, eventState, activeJudges, partitions, evaluations);
  const r2 = getTeamRound2Summary(team, eventState, activeJudges, evaluations);
  const combinedScore =
    r1.officialScore !== null && r2.officialScore !== null
      ? Math.round((r1.officialScore + r2.officialScore) * 10) / 10
      : null;
  const displaySortScore =
    (r1.officialScore ?? 0) + (r2.officialScore ?? 0);

  return { r1, r2, combinedScore, displaySortScore };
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
  missing: MissingEvaluationItem[];
}

export function validateRound1Completion(
  teams: Team[],
  eventState: EventState,
  activeJudges: Judge[],
  partitions: Partition[],
  evaluations: EvaluationRecord[]
): CompletionValidationResult {
  const activeTeams = teams
    .filter((t) => t.registrationStatus !== 'Withdrawn')
    .sort((a, b) => compareTeamIds(a.id, b.id));

  let expectedCount = 0;
  let submittedCount = 0;
  const missing: MissingEvaluationItem[] = [];

  for (const team of activeTeams) {
    const expectedIds = getExpectedRound1JudgeIds(
      team,
      eventState,
      activeJudges,
      partitions
    );
    expectedCount += expectedIds.length;
    for (const jId of expectedIds) {
      const rec = evaluations.find(
        (e) =>
          e.round === 'round1' &&
          e.teamId === team.id &&
          e.judgeId === jId &&
          e.status === 'Submitted'
      );
      if (rec) {
        submittedCount += 1;
      } else {
        const j = activeJudges.find((item) => item.id === jId);
        missing.push({
          teamId: team.id,
          teamName: team.name,
          judgeId: jId,
          judgeName: j?.name ?? jId.toUpperCase(),
        });
      }
    }
  }

  return {
    valid: activeTeams.length > 0 && missing.length === 0,
    expectedCount,
    submittedCount,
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
    .filter((t) => t.shortlisted && t.registrationStatus !== 'Withdrawn')
    .sort((a, b) => compareTeamIds(a.id, b.id));

  const expectedIds = getExpectedRound2JudgeIds(eventState, activeJudges);
  let expectedCount = 0;
  let submittedCount = 0;
  const missing: MissingEvaluationItem[] = [];

  for (const team of shortlistedTeams) {
    expectedCount += expectedIds.length;
    for (const jId of expectedIds) {
      const rec = evaluations.find(
        (e) =>
          e.round === 'round2' &&
          e.teamId === team.id &&
          e.judgeId === jId &&
          e.status === 'Submitted'
      );
      if (rec) {
        submittedCount += 1;
      } else {
        const j = activeJudges.find((item) => item.id === jId);
        missing.push({
          teamId: team.id,
          teamName: team.name,
          judgeId: jId,
          judgeName: j?.name ?? jId.toUpperCase(),
        });
      }
    }
  }

  return {
    valid: shortlistedTeams.length > 0 && missing.length === 0,
    expectedCount,
    submittedCount,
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
