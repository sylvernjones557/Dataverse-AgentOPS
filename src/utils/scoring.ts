import { Round1Scores, Round2Scores, Team } from '../types/evaluation';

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

export function getCombinedScore(team: Team): number {
  const r1 = team.round1Status !== 'Pending' ? sumRound1(team.round1Scores) : 0;
  const r2 = team.round2Status !== 'Pending' ? sumRound2(team.round2Scores) : 0;
  return Math.round((r1 + r2) * 10) / 10;
}

export function sortTeamsByRound1(teams: Team[]): Team[] {
  return [...teams].sort((a, b) => {
    const aEval = a.round1Status !== 'Pending' ? 1 : 0;
    const bEval = b.round1Status !== 'Pending' ? 1 : 0;
    if (aEval !== bEval) return bEval - aEval;
    const diff = sumRound1(b.round1Scores) - sumRound1(a.round1Scores);
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });
}

export function sortTeamsForFinalLeaderboard(teams: Team[]): Team[] {
  const shortlisted = teams.filter((t) => t.shortlisted);
  return [...shortlisted].sort((a, b) => {
    const diff = getCombinedScore(b) - getCombinedScore(a);
    if (diff !== 0) return diff;
    const r2Diff = sumRound2(b.round2Scores) - sumRound2(a.round2Scores);
    if (r2Diff !== 0) return r2Diff;
    return a.id.localeCompare(b.id);
  });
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
