export type ViewId =
  | 'overview'
  | 'teams'
  | 'evaluate-r1'
  | 'progress'
  | 'partitions'
  | 'shortlisting'
  | 'agentxec'
  | 'final-results';

export type RoundPhase = 'round1' | 'round2';

export type EvaluationStatus = 'Pending' | 'Draft' | 'Evaluated';

export interface CriterionDef {
  key: string;
  label: string;
  shortLabel: string;
  max: number;
}

export const ROUND_1_CRITERIA: readonly CriterionDef[] = [
  { key: 'understanding', label: 'Problem Understanding', shortLabel: 'Underst.', max: 10 },
  { key: 'architecture', label: 'Agent Architecture / Workflow Design', shortLabel: 'Arch.', max: 15 },
  { key: 'logic', label: 'Decision-Making and Automation Logic', shortLabel: 'Logic', max: 10 },
  { key: 'feasibility', label: 'Feasibility of Implementation', shortLabel: 'Feasib.', max: 10 },
  { key: 'clarity', label: 'Explanation and Clarity', shortLabel: 'Clarity', max: 5 },
] as const;

export const ROUND_2_CRITERIA: readonly CriterionDef[] = [
  { key: 'implementation', label: 'Functional Implementation of AI Agent', shortLabel: 'Impl.', max: 15 },
  { key: 'orchestration', label: 'Agent Workflow and Orchestration', shortLabel: 'Orch.', max: 10 },
  { key: 'effectiveness', label: 'Problem-Solving Effectiveness', shortLabel: 'Effect.', max: 10 },
  { key: 'execution', label: 'Technical Execution and Integration', shortLabel: 'Exec.', max: 5 },
  { key: 'demo', label: 'Demonstration and Explanation', shortLabel: 'Demo', max: 5 },
  { key: 'innovation', label: 'Innovation and Practical Applicability', shortLabel: 'Innov.', max: 5 },
] as const;

export interface Round1Scores {
  understanding: number;
  architecture: number;
  logic: number;
  feasibility: number;
  clarity: number;
}

export interface Round2Scores {
  implementation: number;
  orchestration: number;
  effectiveness: number;
  execution: number;
  demo: number;
  innovation: number;
}

export interface Team {
  id: string; // e.g., AG-01
  problemCode: string; // e.g., AP-01
  name: string;
  members: string[];
  partitionId: string; // e.g., p1
  round1Status: EvaluationStatus;
  round1Scores: Round1Scores;
  round1Remarks: string;
  shortlisted: boolean;
  round2Status: EvaluationStatus;
  round2Scores: Round2Scores;
  round2Remarks: string;
}

export interface Judge {
  id: string;
  name: string;
  shortName: string;
  role: string;
}

export interface Partition {
  id: string;
  name: string; // Partition 1
  judgeId: string;
}

export interface ActivityItem {
  id: string;
  type: 'success' | 'primary' | 'warning' | 'neutral';
  title: string;
  teamId?: string;
  subtitle: string;
  timestampLabel: string;
}

export interface EvaluationState {
  activeRound: RoundPhase;
  shortlistConfirmed: boolean;
  teams: Team[];
  judges: Judge[];
  partitions: Partition[];
  activities: ActivityItem[];
}
