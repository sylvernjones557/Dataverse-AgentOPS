export type ViewId =
  | 'overview'
  | 'teams'
  | 'evaluate-r1'
  | 'progress'
  | 'partitions'
  | 'shortlisting'
  | 'agentxec'
  | 'final-results'
  | 'all-teams'
  | 'settings';

export type RoundPhase = 'round1' | 'round2';
export type RoundLifecycleStatus = 'not_started' | 'in_progress' | 'completed';
export type PartitionMode = 'enabled' | 'disabled';
export type Round2ScoringMode = 'normal_two_judge' | 'single_judge_exception';
export type RegistrationStatus = 'Registered' | 'Checked In' | 'Withdrawn';
export type ApplicationType = 'on_spot' | 'online';
export type TeamReviewStatus = 'approved' | 'pending' | 'rejected';
export type EvaluationRecordStatus = 'Draft' | 'Submitted';
export type RecommendationOption = 'Shortlist' | 'Hold' | 'Do Not Shortlist' | '';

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

export interface PublishedStandingEntry {
  rank: number;
  teamId: string;
  teamName: string;
  problemCode: string;
  round1Score: number;
  round2Score: number;
  finalScore: number;
  scoringMode: Round2ScoringMode;
}

export interface EventPublicConfig {
  eventTitle: string;
  eventSubtitle: string;
  description: string;
  dateLabel: string;
  timeLabel: string;
  venue: string;
  eventStartIso: string;
  eventEndIso: string;
  round1Status: RoundLifecycleStatus;
  round2Status: RoundLifecycleStatus;
  finalResultsPublished: boolean;
  publishedStandings: PublishedStandingEntry[];
  round1DurationMinutes?: number;
  round2DurationMinutes?: number;
  round1EndsAtIso?: string;
  round2EndsAtIso?: string;
  activeRoundCountdownEndsAtIso?: string;
  activeCountdownLabel?: string;
  updatedAt?: unknown;
}

export interface EventState {
  round1Status: RoundLifecycleStatus;
  round2Status: RoundLifecycleStatus;
  finalResultsPublished: boolean;
  partitionMode: PartitionMode;
  partitionCount: number; // 1 or 2
  shortlistConfirmed: boolean;
  round2ScoringMode: Round2ScoringMode;
  round2ExceptionJudgeId: string; // 'j1' | 'j2' | ''
  activeJudgeEmails: string[];
  updatedAt?: unknown;
}

export interface PublicTeamCard {
  teamId: string;
  name: string;
  initials: string;
  registrationStatus: RegistrationStatus;
  isPublic?: boolean;
  updatedAt?: unknown;
}

export interface Team {
  id: string; // e.g., AG-01
  name: string;
  collegeName?: string;
  departmentName?: string;
  collegeDepartmentKey?: string;
  applicationType?: ApplicationType;
  reviewStatus?: TeamReviewStatus;
  members: string[]; // 1 to 3 student names
  registrationStatus: RegistrationStatus;
  problemCode: string; // e.g., AP-01 or ''
  partitionId: string; // 'p1' | 'p2' | ''
  shortlisted: boolean;
  assignedJudgeEmails: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProblemStatement {
  code: string; // e.g., AP-01
  title: string;
  domain: string;
  description: string;
  assignedTeamId: string; // legacy: most recent team assigned
  assignedTeamIds?: string[]; // all teams sharing this chit
  allowedJudgeEmails: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AllocationHistoryEntry {
  id: string;
  teamId: string;
  previousProblemCode: string;
  newProblemCode: string;
  actorEmail: string;
  reason: string;
  createdAt?: unknown;
}

export interface Judge {
  id: 'j1' | 'j2';
  name: string;
  shortName: string;
  role: string;
  username: string;
  email: string;
  uid: string;
  active: boolean;
  createdBy?: string;
  updatedAt?: unknown;
}

export interface Partition {
  id: 'p1' | 'p2';
  name: string;
  judgeId: string;
  judgeEmail: string;
  updatedAt?: unknown;
}

export interface EvaluationRecord {
  id: string; // r1_AG-01_j1 or r2_AG-01_j1
  round: RoundPhase;
  teamId: string;
  judgeId: 'j1' | 'j2';
  judgeEmail: string;
  status: EvaluationRecordStatus;
  scores: Round1Scores | Round2Scores;
  total: number;
  recommendation: RecommendationOption;
  remarks: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  submittedAt: unknown;
}

export type AuditActionType =
  | 'start_round1'
  | 'stop_reset_round1'
  | 'complete_round1'
  | 'override_complete_round1'
  | 'reopen_round1'
  | 'start_round2'
  | 'stop_reset_round2'
  | 'complete_round2'
  | 'reopen_round2'
  | 'set_round2_mode'
  | 'publish_final_results'
  | 'confirm_shortlist'
  | 'save_evaluation_draft'
  | 'submit_evaluation'
  | 'reopen_evaluation'
  | 'sign_in'
  | 'sign_out'
  | 'manage_team'
  | 'manage_problem'
  | 'manage_judge'
  | 'assign_problem'
  | 'update_event_config'
  | 'shortlist_change'
  | 'review_registration';

export interface AuditLogEntry {
  id: string;
  action: AuditActionType;
  actorEmail: string;
  reason: string;
  details: string;
  createdAt?: unknown;
}

export interface AdminUser {
  uid: string;
  email: string;
  displayName: string;
  createdAt?: unknown;
}

export type AuthRole = 'public' | 'admin' | 'judge' | 'unauthorized';
