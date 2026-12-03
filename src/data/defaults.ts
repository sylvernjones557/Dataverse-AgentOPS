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
    name: 'Neural Architects',
    collegeName: 'Loyola College, Chennai',
    departmentName: 'Data Science',
    applicationType: 'online',
    members: ['Aarav Mehta', 'Priya Nair', 'Kabir Rao'],
    memberContacts: [
      { name: 'Aarav Mehta', email: 'aarav.mehta@example.com', mobile: '9840111001' },
      { name: 'Priya Nair', email: 'priya.nair@example.com', mobile: '9840111002' },
      { name: 'Kabir Rao', email: 'kabir.rao@example.com', mobile: '9840111003' },
    ],
  },
  {
    name: 'Data Titans',
    collegeName: 'Anna University, Chennai',
    departmentName: 'Computer Science',
    applicationType: 'online',
    members: ['Rohan Verma', 'Sneha Kulkarni', 'Dev Patel'],
    memberContacts: [
      { name: 'Rohan Verma', email: 'rohan.verma@example.com', mobile: '9840111004' },
      { name: 'Sneha Kulkarni', email: 'sneha.kulkarni@example.com', mobile: '9840111005' },
      { name: 'Dev Patel', email: 'dev.patel@example.com', mobile: '9840111006' },
    ],
  },
  {
    name: 'AI Mavericks',
    collegeName: 'SSN College of Engineering',
    departmentName: 'AI & Machine Learning',
    applicationType: 'on_spot',
    members: ['Ananya Sharma', 'Siddharth Joshi'],
    memberContacts: [
      { name: 'Ananya Sharma', email: 'ananya.sharma@example.com', mobile: '9840111007' },
      { name: 'Siddharth Joshi', email: 'siddharth.joshi@example.com', mobile: '9840111008' },
    ],
  },
  {
    name: 'Logic Labs',
    collegeName: 'SRM Institute of Science & Technology',
    departmentName: 'Information Technology',
    applicationType: 'online',
    members: ['Vikram Iyer', 'Meera Krishnan', 'Neel Das'],
    memberContacts: [
      { name: 'Vikram Iyer', email: 'vikram.iyer@example.com', mobile: '9840111009' },
      { name: 'Meera Krishnan', email: 'meera.krishnan@example.com', mobile: '9840111010' },
      { name: 'Neel Das', email: 'neel.das@example.com', mobile: '9840111011' },
    ],
  },
  {
    name: 'Visionary Agents',
    collegeName: 'VIT Chennai',
    departmentName: 'Robotics & AI',
    applicationType: 'on_spot',
    members: ['Ishaan Gupta', 'Tara Menon'],
    memberContacts: [
      { name: 'Ishaan Gupta', email: 'ishaan.gupta@example.com', mobile: '9840111012' },
      { name: 'Tara Menon', email: 'tara.menon@example.com', mobile: '9840111013' },
    ],
  },
  {
    name: 'Quantum Builders',
    collegeName: 'PSG College of Technology',
    departmentName: 'Cyber Security',
    applicationType: 'online',
    members: ['Karan Malhotra', 'Riya Sen', 'Aditya Bose'],
    memberContacts: [
      { name: 'Karan Malhotra', email: 'karan.malhotra@example.com', mobile: '9840111014' },
      { name: 'Riya Sen', email: 'riya.sen@example.com', mobile: '9840111015' },
      { name: 'Aditya Bose', email: 'aditya.bose@example.com', mobile: '9840111016' },
    ],
  },
  {
    name: 'Prompt Pioneers',
    collegeName: 'Madras Institute of Technology',
    departmentName: 'Software Engineering',
    applicationType: 'online',
    members: ['Nikhil Subramanian', 'Divya Ramesh', 'Arjun Rao'],
    memberContacts: [
      { name: 'Nikhil Subramanian', email: 'nikhil.subramanian@example.com', mobile: '9840111017' },
      { name: 'Divya Ramesh', email: 'divya.ramesh@example.com', mobile: '9840111018' },
      { name: 'Arjun Rao', email: 'arjun.rao@example.com', mobile: '9840111019' },
    ],
  },
  {
    name: 'Synapse Crew',
    collegeName: 'SASTRA Deemed University',
    departmentName: 'Cloud & Edge Systems',
    applicationType: 'on_spot',
    members: ['Harish Kumar', 'Pooja Varma'],
    memberContacts: [
      { name: 'Harish Kumar', email: 'harish.kumar@example.com', mobile: '9840111020' },
      { name: 'Pooja Varma', email: 'pooja.varma@example.com', mobile: '9840111021' },
    ],
  },
];
