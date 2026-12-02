export interface OfficialProblem {
  code: string;
  title: string;
  task: string;
  mustHandle: string;
  rules: string;
}

export const OFFICIAL_PROBLEMS: OfficialProblem[] = [
  {
    code: 'P-001',
    title: 'Natural Language Data Analyst Agent',
    task: 'Build an agent that answers plain-English questions on a CSV dataset, generates charts/stats, and highlights sharp drops or anomalies.',
    mustHandle: 'Ignore empty/corrupted rows or mismatched date formats without crashing.',
    rules: 'Free/open-source tools only; 30 min A4 design + 90 min build.',
  },
  {
    code: 'P-002',
    title: 'Intelligent Document Research & Policy Comparison Agent',
    task: 'Build an agent that searches multiple policy documents, answers queries with exact page/section citations, and flags contradictions between versions.',
    mustHandle: 'Refuse to answer rather than guessing when the policy lacks evidence.',
    rules: 'Free/open-source tools only; 30 min A4 design + 90 min build.',
  },
  {
    code: 'P-003',
    title: 'Natural Language-to-SQL Database Agent',
    task: 'Build an agent that converts English questions into SQL queries on a SQLite database, self-corrects syntax errors, and explains the output.',
    mustHandle: 'Block destructive queries (DROP, DELETE, UPDATE) safely.',
    rules: 'Free/open-source tools only; 30 min A4 design + 90 min build.',
  },
  {
    code: 'P-004',
    title: 'AI-Powered IT Helpdesk Triage & Auto-Resolution Agent',
    task: 'Build an agent that classifies support tickets by urgency, auto-resolves routine issues (e.g., password resets) via a KB, and summarizes critical issues for Tier-2.',
    mustHandle: 'Prioritize VIP users and system outages ahead of normal queue order.',
    rules: 'Free/open-source tools only; 30 min A4 design + 90 min build.',
  },
  {
    code: 'P-005',
    title: 'Multimodal Smart Waste Management & Contamination Agent',
    task: 'Build an agent that classifies uploaded waste images, checks disposal rules, and flags hazardous or full-bin alerts.',
    mustHandle: 'Flag dirty/mixed items (e.g., greasy food box or liquid-filled bottle) as contaminated.',
    rules: 'Free/open-source tools only; 30 min A4 design + 90 min build.',
  },
  {
    code: 'P-006',
    title: 'Automated Contract & SLA Compliance Reviewer Agent',
    task: 'Build an agent that checks a vendor contract against a company legal checklist, scores risk, and drafts redline counter-proposals.',
    mustHandle: 'Flag unlimited liability, auto-renewal traps, and uncapped indemnity clauses.',
    rules: 'Free/open-source tools only; 30 min A4 design + 90 min build.',
  },
  {
    code: 'P-007',
    title: 'Smart Resume Screening & Interview Question Generator Agent',
    task: 'Build an agent that scores candidate resumes against a job description with evidence quotes and generates tailored interview questions for top matches.',
    mustHandle: 'Immediately flag/reject candidates missing a mandatory hard requirement (e.g., required years of experience) despite keyword matches.',
    rules: 'Free/open-source tools only; 30 min A4 design + 90 min build.',
  },
  {
    code: 'P-008',
    title: 'Clinical Appointment & Symptom Pre-Triage Routing Agent',
    task: 'Build an agent that extracts symptoms from patient notes, assigns urgency (Routine / Urgent / Emergency), matches a specialist, and drafts a doctor brief.',
    mustHandle: 'Immediately escalate combined red-flag symptoms (e.g., chest pain + breathlessness).',
    rules: 'Free/open-source tools only; 30 min A4 design + 90 min build.',
  },
  {
    code: 'P-009',
    title: 'Meeting Transcript-to-Action & Task Assignment Agent',
    task: 'Build an agent that extracts action items, owners, and deadlines from raw meeting transcripts and drafts follow-up reminder messages.',
    mustHandle: 'Flag ambiguous tasks lacking an owner or deadline under a "Needs Clarification" alert instead of guessing.',
    rules: 'Free/open-source tools only; 30 min A4 design + 90 min build.',
  },
  {
    code: 'P-010',
    title: 'Personalized Study Plan & Weakness Remediation Agent',
    task: 'Build an agent that analyses mock test scores and exam dates, builds a day-by-day revision plan, and generates practice questions for weak topics.',
    mustHandle: 'Re-balance daily hours automatically if the exam is under 7 days away.',
    rules: 'Free/open-source tools only; 30 min A4 design + 90 min build.',
  },
  {
    code: 'P-011',
    title: 'Academic / Research Paper Literature Gap & Citation Synthesizer Agent',
    task: 'Build an agent that extracts methods, datasets, and limitations from multiple research papers, builds a comparison matrix, and identifies research gaps.',
    mustHandle: 'Flag contradictory findings between papers explicitly instead of blending them together.',
    rules: 'Free/open-source tools only; 30 min A4 design + 90 min build.',
  },
  {
    code: 'P-012',
    title: 'Social Media Brand Crisis & Sentiment Escalation Agent',
    task: 'Build an agent that filters customer mentions, detects negative sentiment spikes, triggers crisis alerts, and drafts public replies.',
    mustHandle: 'Catch sarcasm and passive-aggressive complaints that bypass basic keyword filters.',
    rules: 'Free/open-source tools only; 30 min A4 design + 90 min build.',
  },
  {
    code: 'P-013',
    title: 'Campus / Event Facility & Timetable Clash Resolver Agent',
    task: 'Build an agent that checks facility booking requests against a room timetable CSV, resolves clashes, and suggests valid alternate slots or rooms.',
    mustHandle: 'Block bookings where expected headcount exceeds room seating capacity even if the time slot is free.',
    rules: 'Free/open-source tools only; 30 min A4 design + 90 min build.',
  },
  {
    code: 'P-014',
    title: 'HR Employee Onboarding & Policy Query Concierge Agent',
    task: 'Build an agent that guides new hires through onboarding steps, answers handbook policy queries, and generates mock IT provisioning tickets.',
    mustHandle: 'Require explicit manager approval for sensitive Finance or Production DB access.',
    rules: 'Free/open-source tools only; 30 min A4 design + 90 min build.',
  },
  {
    code: 'P-015',
    title: 'Grant / Tender Proposal Eligibility & Compliance Checker Agent',
    task: 'Build an agent that checks a company profile against tender rules, flags missing certifications, and outputs a Go / No-Go checklist.',
    mustHandle: 'Trigger an immediate No-Go if any mandatory hard-stop criterion (e.g., ISO or years active) fails.',
    rules: 'Free/open-source tools only; 30 min A4 design + 90 min build.',
  },
];
