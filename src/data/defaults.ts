import {
  EventPublicConfig,
  EventState,
  Judge,
  Round1Scores,
  Round2Scores,
} from '../types/evaluation';

export const EMPTY_R1_SCORES: Round1Scores = {
  understanding: 0,
  architecture: 0,
  logic: 0,
  feasibility: 0,
  clarity: 0,
};

export const EMPTY_R2_SCORES: Round2Scores = {
  implementation: 0,
  orchestration: 0,
  effectiveness: 0,
  execution: 0,
  demo: 0,
  innovation: 0,
};

export const DEFAULT_PUBLIC_CONFIG: EventPublicConfig = {
  eventTitle: 'DATAVERSE — AGENTOPS',
  eventSubtitle: 'AI Agent Hackathon · Department of Data Science',
  description:
    'An AI Agent Hackathon where innovators transform real-world business challenges into intelligent, autonomous and practical solutions.',
  dateLabel: '04 December 2026',
  timeLabel: '11:00 AM – 02:00 PM',
  venue: 'Loyola College, Chennai',
  eventStartIso: '2026-12-04T11:00:00+05:30',
  eventEndIso: '2026-12-04T14:00:00+05:30',
  round1Status: 'not_started',
  round2Status: 'not_started',
  finalResultsPublished: false,
  publishedStandings: [],
  round1DurationMinutes: 30,
  round2DurationMinutes: 45,
  round1EndsAtIso: '',
  round2EndsAtIso: '',
  activeRoundCountdownEndsAtIso: '',
  activeCountdownLabel: '',
  adminSessionActive: false,
  adminLastHeartbeatAtIso: '',
  adminSessionId: '',
};

export const DEFAULT_EVENT_STATE: EventState = {
  round1Status: 'not_started',
  round2Status: 'not_started',
  finalResultsPublished: false,
  shortlistConfirmed: false,
  round2ScoringMode: 'normal_two_judge',
  round2ExceptionJudgeId: '',
  activeJudgeEmails: [
    'judge1@judge.agentops.local',
    'judge2@judge.agentops.local',
    'judge3@judge.agentops.local',
  ],
  manualFinalOrder: [],
};

export const DEFAULT_JUDGES: Judge[] = [
  {
    id: 'j1',
    name: 'Judge 1',
    shortName: 'Judge 1',
    role: 'Panel Evaluator · Seat 1',
    username: 'judge1',
    email: 'judge1@judge.agentops.local',
    uid: '',
    active: true,
  },
  {
    id: 'j2',
    name: 'Judge 2',
    shortName: 'Judge 2',
    role: 'Panel Evaluator · Seat 2',
    username: 'judge2',
    email: 'judge2@judge.agentops.local',
    uid: '',
    active: true,
  },
  {
    id: 'j3',
    name: 'Judge 3',
    shortName: 'Judge 3',
    role: 'Panel Evaluator · Seat 3',
    username: 'judge3',
    email: 'judge3@judge.agentops.local',
    uid: '',
    active: true,
  },
];

export const SAMPLE_PROBLEMS = [
  {
    title: 'Autonomous Incident Triage & Root-Cause Orchestrator',
    domain: 'DevOps & SRE',
    description:
      'Design an agent workflow that ingests multi-service alert storms, correlates trace anomalies, proposes safe rollback actions, and enforces human approval gates.',
  },
  {
    title: 'Clinical Scheduling & Prior-Authorization Coordinator',
    domain: 'Healthcare Ops',
    description:
      'Architect a compliant multi-agent pipeline that verifies patient eligibility, flags missing documentation, and drafts structured authorization packets.',
  },
  {
    title: 'Supply-Chain Disruption & Rerouting Negotiator',
    domain: 'Logistics',
    description:
      'Build a decision-making agent system capable of detecting port delays, evaluating alternate carrier SLAs, and optimizing inventory reallocation.',
  },
  {
    title: 'Financial Anomaly & Audit Evidence Synthesizer',
    domain: 'FinTech',
    description:
      'Construct an agent workflow that reconciles ledger discrepancies across payment rails and compiles deterministic audit trails with citation verification.',
  },
  {
    title: 'Enterprise Knowledge Drift & Policy Compliance Reviewer',
    domain: 'Governance',
    description:
      'Design an autonomous reviewer that detects outdated SOPs, cross-checks regulatory updates, and routes scoped revision diffs to document owners.',
  },
  {
    title: 'Automated Field-Service Dispatch & Parts Forecaster',
    domain: 'Industrial AI',
    description:
      'Create an orchestration graph that matches technician certifications, optimizes dispatch routing, and pre-stages replacement hardware.',
  },
];

export const SAMPLE_TEAMS: Array<{
  name: string;
  collegeName: string;
  departmentName: string;
  applicationType: 'online' | 'on_spot';
  members: string[];
  memberContacts: Array<{ name: string; email: string; mobile: string }>;
}> = [
  {
    name: 'Team Harini',
    collegeName: 'Ethiraj College for Women',
    departmentName: 'Computer Science',
    applicationType: 'online',
    members: ['Harini', 'Akshaya', 'Janani'],
    memberContacts: [
      { name: 'Harini', email: 'hariniizzz04@gmail.com', mobile: '9841841806' },
      { name: 'Akshaya', email: 'harinidevesh63@gmail.com', mobile: '9092872656' },
      { name: 'Janani', email: 'dillibabu27172@gmail.com', mobile: '8122297332' },
    ],
  },
  {
    name: 'Team Ragavi',
    collegeName: 'Rajalakshmi Institute of Technology',
    departmentName: 'AI & DS',
    applicationType: 'online',
    members: ['Ragavi', 'Shivani S'],
    memberContacts: [
      { name: 'Ragavi', email: 'ragavibalu2008@gmail.com', mobile: '9840882806' },
      { name: 'Shivani S', email: 'shivani.260296@aids.ritchennai.edu.in', mobile: '7010923009' },
    ],
  },
  {
    name: 'Team Nitin Kumar',
    collegeName: 'SRM University, Potheri',
    departmentName: 'Computer Applications',
    applicationType: 'online',
    members: ['NITIN KUMAR AV', 'dhaneshwaran k'],
    memberContacts: [
      { name: 'NITIN KUMAR AV', email: 'nitink0408@gmail.com', mobile: '9445225217' },
      { name: 'dhaneshwaran k', email: 'dhaneshwaran2006@gmail.com', mobile: '9384558421' },
    ],
  },
  {
    name: 'Team Rifa Asiya',
    collegeName: "Women's Christian College",
    departmentName: 'Computer Applications',
    applicationType: 'online',
    members: ['Rifa Asiya B.A', 'Shazia Syedi. M', 'Jai Sudha'],
    memberContacts: [
      { name: 'Rifa Asiya B.A', email: 'rifaasiyaba@gmail.com', mobile: '9043631199' },
      { name: 'Shazia Syedi. M', email: 'shaziasyedi222@gmail.com', mobile: '7200879164' },
      { name: 'Jai Sudha', email: 'jaisudha1608@gmail.com', mobile: '8778173319' },
    ],
  },
  {
    name: 'Team Rohit Khanna',
    collegeName: 'Rajalakshmi Institute of Technology',
    departmentName: 'Artificial Intelligence and Data Science',
    applicationType: 'online',
    members: ['ROHIT KHANNA B K', 'SAIPALANIAPPAN T'],
    memberContacts: [
      { name: 'ROHIT KHANNA B K', email: 'bkrohitkhanna@gmail.com', mobile: '9444986360' },
      { name: 'SAIPALANIAPPAN T', email: 'shortcircuitclix@gmail.com', mobile: '9444986360' },
    ],
  },
  {
    name: 'Team Keerthi Sri',
    collegeName: "Women's Christian College, Chennai",
    departmentName: 'Data Science',
    applicationType: 'online',
    members: ['Keerthi Sri S', 'Prathiksha P S'],
    memberContacts: [
      { name: 'Keerthi Sri S', email: 'keerthisri0604@gmail.com', mobile: '7010226561' },
      { name: 'Prathiksha P S', email: 'prathikshasesdiri@gmail.com', mobile: '7806978832' },
    ],
  },
  {
    name: 'Team Sathiyanathan',
    collegeName: 'SRM Institute of Science & Technology, Ramapuram',
    departmentName: 'Computer Applications',
    applicationType: 'online',
    members: ['S Sathiyanathan', 'Surya K', 'S. MANOJ KIRAN'],
    memberContacts: [
      { name: 'S Sathiyanathan', email: 'sathiyanathan.swami@gmail.com', mobile: '6383606751' },
      { name: 'Surya K', email: 'professionalsurya3@gmail.com', mobile: '7904888131' },
      { name: 'S. MANOJ KIRAN', email: 'manojkiranscs319@gmail.com', mobile: '7904320399' },
    ],
  },
  {
    name: 'Team Vivitha',
    collegeName: 'M.O.P. Vaishnav College for Women',
    departmentName: 'Data Science',
    applicationType: 'online',
    members: ['Vivitha R', 'Jayani K B', 'Akshita M'],
    memberContacts: [
      { name: 'Vivitha R', email: 'vivitharanganathan@gmail.com', mobile: '8190001808' },
      { name: 'Jayani K B', email: 'jayanikumaresh@gmail.com', mobile: '7200105983' },
      { name: 'Akshita M', email: 'makshita2812@gmail.com', mobile: '7200582764' },
    ],
  },
];
