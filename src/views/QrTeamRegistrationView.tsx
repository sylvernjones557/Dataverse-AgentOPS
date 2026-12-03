import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { doc, getDocFromServer, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Loader2,
  Plus,
  QrCode,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { db } from '../firebase';
import { useEvaluation } from '../context/EvaluationContext';
import {
  QrRegistrationSession,
  QrTeamSubmission,
  TeamMemberContact,
} from '../types/evaluation';
import {
  isValidStudentEmail,
  isValidStudentMobile,
  sanitizeMemberContacts,
} from '../utils/teamContacts';

const EMPTY_CONTACT: TeamMemberContact = { name: '', email: '', mobile: '' };
const TOKEN_REGEX = /^[a-zA-Z0-9_-]{20,64}$/;

interface QrTeamRegistrationViewProps {
  token: string;
  onExit: () => void;
}

type SessionState =
  | { kind: 'loading' }
  | { kind: 'invalid'; message: string }
  | { kind: 'expired'; message: string }
  | { kind: 'ready'; session: QrRegistrationSession }
  | { kind: 'submitted'; submission: QrTeamSubmission };

export function QrTeamRegistrationView({
  token,
  onExit,
}: QrTeamRegistrationViewProps) {
  const { publicConfig } = useEvaluation();
  const [sessionState, setSessionState] = useState<SessionState>({ kind: 'loading' });
  const [nowMs, setNowMs] = useState(() => Date.now());
  const mountedAtRef = useRef<number>(Date.now());

  // Form fields (strictly scoped: On-Spot only, NO Problem Code)
  const [teamName, setTeamName] = useState('');
  const [collegeName, setCollegeName] = useState('');
  const [collegeDropdownOpen, setCollegeDropdownOpen] = useState(false);
  const [departmentName, setDepartmentName] = useState('');
  const [members, setMembers] = useState<TeamMemberContact[]>([
    { ...EMPTY_CONTACT },
    { ...EMPTY_CONTACT },
  ]);
  const [honeypot, setHoneypot] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    mountedAtRef.current = Date.now();
    let cancelled = false;

    const verifyToken = async () => {
      const cleanToken = token.trim();
      if (!TOKEN_REGEX.test(cleanToken)) {
        setSessionState({
          kind: 'invalid',
          message: 'This QR registration link is malformed or invalid.',
        });
        return;
      }

      try {
        const snap = await getDocFromServer(doc(db, 'qrRegistrations', cleanToken));
        if (cancelled) return;
        if (!snap.exists()) {
          setSessionState({
            kind: 'invalid',
            message: 'This QR code has already been used, cancelled, or does not exist.',
          });
          return;
        }
        const data = snap.data() as QrRegistrationSession;
        if (data.status !== 'open') {
          setSessionState({
            kind: 'invalid',
            message: 'This QR code session is already completed or closed.',
          });
          return;
        }
        const expMs = Date.parse(data.expiresAtIso);
        if (!Number.isFinite(expMs) || Date.now() > expMs) {
          setSessionState({
            kind: 'expired',
            message: 'This QR registration link has expired. Ask the organizer for a fresh QR code.',
          });
          return;
        }
        setSessionState({ kind: 'ready', session: data });
      } catch {
        if (cancelled) return;
        setSessionState({
          kind: 'invalid',
          message:
            'This QR registration code has already been used, expired, or was cancelled by the organizer.',
        });
      }
    };

    void verifyToken();
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const remainingSeconds = useMemo(() => {
    if (sessionState.kind !== 'ready') return 0;
    const expMs = Date.parse(sessionState.session.expiresAtIso);
    return Math.max(0, Math.floor((expMs - nowMs) / 1000));
  }, [sessionState, nowMs]);

  useEffect(() => {
    if (sessionState.kind === 'ready' && remainingSeconds === 0) {
      setSessionState({
        kind: 'expired',
        message: 'This QR session timed out. Ask the organizer to generate a new QR code.',
      });
    }
  }, [sessionState.kind, remainingSeconds]);

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const collegeSuggestions = useMemo(() => {
    if (sessionState.kind !== 'ready') return [];
    return sessionState.session.collegeSuggestions ?? [];
  }, [sessionState]);

  const filteredCollegeSuggestions = useMemo(() => {
    if (collegeSuggestions.length === 0) return [];
    const q = collegeName.trim().toLowerCase();
    if (!q) return collegeSuggestions.slice(0, 6);
    return collegeSuggestions
      .filter((c) => c.toLowerCase().includes(q) && c.toLowerCase() !== q)
      .slice(0, 6);
  }, [collegeSuggestions, collegeName]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (sessionState.kind !== 'ready') return;

    // Anti-abuse checks
    if (honeypot.trim().length > 0) {
      setFormError('Submission rejected.');
      return;
    }
    if (Date.now() - mountedAtRef.current < 1500) {
      setFormError('Please review your team details for a moment before submitting.');
      return;
    }

    const cleanTeamName = teamName.trim().slice(0, 100);
    const cleanCollege = collegeName.trim().slice(0, 160);
    const cleanDepartment = departmentName.trim().slice(0, 120);
    const cleanContacts = sanitizeMemberContacts(members);

    if (!cleanTeamName) {
      setFormError('Enter your Team Name.');
      return;
    }
    if (!cleanCollege) {
      setFormError('Enter your College Name.');
      return;
    }
    if (!cleanDepartment) {
      setFormError('Enter your Department(s).');
      return;
    }
    if (cleanContacts.length === 0 || cleanContacts.length > 3) {
      setFormError('Enter details for 1 to 3 student members.');
      return;
    }

    for (let i = 0; i < cleanContacts.length; i++) {
      const c = cleanContacts[i];
      if (!c.name) {
        setFormError(`Enter Student ${i + 1}'s full name.`);
        return;
      }
      if (i === 0) {
        if (!isValidStudentEmail(c.email)) {
          setFormError(`Enter a valid Email ID for Student 1 (${c.name}).`);
          return;
        }
        if (!isValidStudentMobile(c.mobile)) {
          setFormError(
            `Enter a valid 10 to 15 digit Mobile Number for Student 1 (${c.name}).`
          );
          return;
        }
      } else {
        if (c.email && !isValidStudentEmail(c.email)) {
          setFormError(
            `Enter a valid Email ID for Student ${i + 1} (${c.name}) or leave it blank.`
          );
          return;
        }
        if (c.mobile && !isValidStudentMobile(c.mobile)) {
          setFormError(
            `Enter a valid 10 to 15 digit Mobile Number for Student ${i + 1} (${c.name}) or leave it blank.`
          );
          return;
        }
      }
    }

    const submission: QrTeamSubmission = {
      teamName: cleanTeamName,
      collegeName: cleanCollege,
      departmentName: cleanDepartment,
      applicationType: 'on_spot',
      memberContacts: cleanContacts,
    };

    setSubmitting(true);
    try {
      await updateDoc(doc(db, 'qrRegistrations', token.trim()), {
        status: 'submitted',
        submission,
        submittedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSessionState({ kind: 'submitted', submission });
    } catch {
      setFormError(
        'Could not complete registration — this single-use QR link may have expired or already been used. Ask the organizer for a fresh QR code.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-on-background px-4 py-6 sm:py-10 flex flex-col items-center justify-start">
      <div className="w-full max-w-xl flex flex-col gap-5">
        {/* Compact Header */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-[11px] bg-[#0A84FF]/15 border border-[#0A84FF]/30 flex items-center justify-center shrink-0">
              <QrCode className="w-4 h-4 text-[#64D2FF]" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64D2FF] truncate">
                {publicConfig.eventTitle || 'DATAVERSE — AGENTOPS'}
              </p>
              <h1 className="text-[18px] sm:text-[20px] font-semibold text-on-surface leading-tight">
                On-Spot Team Registration
              </h1>
            </div>
          </div>

          {sessionState.kind === 'ready' && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[9px] bg-white/[0.06] border border-white/[0.1] text-[12px] font-mono text-[#64D2FF] shrink-0">
              <Clock className="w-3.5 h-3.5" />
              <span>{formatCountdown(remainingSeconds)}</span>
            </div>
          )}
        </header>

        {sessionState.kind === 'loading' && (
          <section className="apple-card rounded-[20px] p-8 flex flex-col items-center justify-center gap-3 text-center">
            <Loader2 className="w-6 h-6 text-[#0A84FF] motion-safe:animate-spin" />
            <p className="text-[14px] text-text-secondary">
              Verifying single-use registration token…
            </p>
          </section>
        )}

        {(sessionState.kind === 'invalid' || sessionState.kind === 'expired') && (
          <section className="apple-card rounded-[20px] p-7 flex flex-col items-center text-center gap-4">
            <div className="w-12 h-12 rounded-full bg-warning/15 border border-warning/35 flex items-center justify-center text-warning">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="flex flex-col gap-1.5">
              <h2 className="text-[19px] font-semibold text-on-surface">
                {sessionState.kind === 'expired'
                  ? 'Registration QR Expired'
                  : 'QR Link Unavailable'}
              </h2>
              <p className="text-[14px] text-text-secondary max-w-md">
                {sessionState.message}
              </p>
            </div>
            <button
              type="button"
              onClick={onExit}
              className="apple-btn-secondary inline-flex items-center gap-2 min-h-10 px-4 rounded-[11px] text-[13.5px] font-medium"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Event Portal</span>
            </button>
          </section>
        )}

        {sessionState.kind === 'submitted' && (
          <section className="apple-card rounded-[20px] p-7 flex flex-col items-center text-center gap-4">
            <div className="w-12 h-12 rounded-full bg-success/15 border border-success/35 flex items-center justify-center text-success">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="flex flex-col gap-1.5">
              <h2 className="text-[20px] font-semibold text-on-surface">
                Team Registration Submitted
              </h2>
              <p className="text-[14px] text-text-secondary max-w-md">
                Your details for{' '}
                <strong className="text-on-surface">
                  {sessionState.submission.teamName}
                </strong>{' '}
                have been sent to the organizer dashboard. This QR link is now closed.
              </p>
            </div>

            <div className="w-full rounded-[14px] bg-white/[0.04] border border-white/[0.08] p-4 text-left flex flex-col gap-2 text-[13px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-text-secondary">College</span>
                <span className="text-on-surface font-medium text-right">
                  {sessionState.submission.collegeName}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-text-secondary">Department(s)</span>
                <span className="text-on-surface font-medium text-right">
                  {sessionState.submission.departmentName}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-text-secondary">Registration Mode</span>
                <span className="font-mono text-[11.5px] uppercase text-[#FF9F0A]">
                  On-Spot
                </span>
              </div>
              <div className="pt-2 border-t border-white/[0.07]">
                <span className="text-[11.5px] text-text-secondary block mb-1">
                  Members ({sessionState.submission.memberContacts.length})
                </span>
                <ul className="flex flex-col gap-1">
                  {sessionState.submission.memberContacts.map((m, idx) => (
                    <li key={idx} className="text-on-surface">
                      {idx + 1}. {m.name}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <p className="text-[12px] text-text-secondary">
              Your Team ID and Problem Chit will be assigned at the organizer desk.
            </p>

            <button
              type="button"
              onClick={onExit}
              className="apple-btn-primary min-h-10 px-5 rounded-[11px] text-[13.5px] font-semibold"
            >
              Done · Open Event Page
            </button>
          </section>
        )}

        {sessionState.kind === 'ready' && (
          <form
            onSubmit={handleSubmit}
            className="apple-card rounded-[20px] p-5 sm:p-6 flex flex-col gap-4"
            noValidate
          >
            <div className="rounded-[11px] bg-[#0A84FF]/10 border border-[#0A84FF]/25 px-3.5 py-2.5 flex items-start gap-2.5 text-[12.5px] text-text-secondary">
              <ShieldCheck className="w-4 h-4 text-[#64D2FF] shrink-0 mt-0.5" />
              <span>
                Single-use <strong className="text-[#FF9F0A] font-semibold">On-Spot</strong> check-in link. Student 1 contact details are required (Students 2 &amp; 3 contacts are optional). Problem chits are assigned by the organizer afterwards.
              </span>
            </div>

            {/* Honeypot trap field for automated bot protection */}
            <div
              aria-hidden="true"
              className="absolute -left-[9999px] w-px h-px overflow-hidden opacity-0 pointer-events-none"
            >
              <label>
                Website
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-text-secondary">
                Team Name *
              </span>
              <input
                type="text"
                required
                maxLength={100}
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="e.g., Neural Architects"
                className="min-h-11 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
              />
            </label>

            <div className="flex flex-col gap-1 relative">
              <label htmlFor="qr-college-input" className="text-[12px] font-medium text-text-secondary">
                College Name *
              </label>
              <input
                id="qr-college-input"
                type="text"
                list="qr-known-colleges"
                required
                maxLength={160}
                value={collegeName}
                onFocus={() => setCollegeDropdownOpen(true)}
                onBlur={() => setCollegeDropdownOpen(false)}
                onChange={(e) => {
                  setCollegeName(e.target.value);
                  setCollegeDropdownOpen(true);
                }}
                placeholder="Start typing or pick a registered college…"
                autoComplete="off"
                className="min-h-11 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
              />
              <datalist id="qr-known-colleges">
                {collegeSuggestions.map((college) => (
                  <option key={college} value={college} />
                ))}
              </datalist>
              {collegeDropdownOpen && filteredCollegeSuggestions.length > 0 && (
                <div
                  role="listbox"
                  aria-label="College suggestions"
                  className="mt-1 rounded-[12px] bg-[#1C1C1E] border border-white/[0.14] shadow-xl overflow-hidden divide-y divide-white/[0.06]"
                >
                  {filteredCollegeSuggestions.map((college) => (
                    <button
                      key={college}
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        setCollegeName(college);
                        setCollegeDropdownOpen(false);
                      }}
                      className="w-full text-left px-3 py-2.5 text-[13px] text-on-surface hover:bg-[#0A84FF]/15 active:bg-[#0A84FF]/25 transition-colors"
                    >
                      {college}
                    </button>
                  ))}
                </div>
              )}
              {collegeSuggestions.length > 0 && (
                <span className="text-[11px] text-text-secondary">
                  Autofill enabled ({collegeSuggestions.length} registered college
                  {collegeSuggestions.length === 1 ? '' : 's'})
                </span>
              )}
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-text-secondary">
                Department(s) *
              </span>
              <input
                type="text"
                required
                maxLength={120}
                value={departmentName}
                onChange={(e) => setDepartmentName(e.target.value)}
                placeholder="e.g., Data Science / AI & DS"
                className="min-h-11 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
              />
            </label>

            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-text-secondary">
                  Student Members (1 to 3 — Student 1 contact required)
                </span>
                {members.length < 3 && (
                  <button
                    type="button"
                    onClick={() =>
                      setMembers((prev) => [...prev, { ...EMPTY_CONTACT }])
                    }
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0A84FF] hover:opacity-80 min-h-8 px-1 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Student</span>
                  </button>
                )}
              </div>

              {members.map((member, idx) => (
                <div
                  key={idx}
                  className="rounded-[12px] bg-white/[0.04] border border-white/[0.08] p-3 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11.5px] font-semibold text-[#64D2FF]">
                      {idx === 0
                        ? 'Student 1 (Primary Contact — Email & Mobile required)'
                        : `Student ${idx + 1} (Email & Mobile optional)`}
                    </span>
                    {members.length > 1 && idx > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setMembers((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="min-w-8 min-h-8 flex items-center justify-center rounded-[8px] text-text-secondary hover:text-danger hover:bg-white/[0.06]"
                        aria-label={`Remove student ${idx + 1}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <input
                    type="text"
                    required={idx === 0}
                    maxLength={100}
                    value={member.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setMembers((prev) =>
                        prev.map((m, i) => (i === idx ? { ...m, name: val } : m))
                      );
                    }}
                    placeholder={
                      idx === 0
                        ? 'Student 1 full name *'
                        : `Student ${idx + 1} full name (optional)`
                    }
                    className="w-full min-h-10 px-3 rounded-[9px] bg-white/[0.07] border border-white/[0.09] text-[13.5px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="email"
                      required={idx === 0}
                      maxLength={200}
                      autoComplete="email"
                      value={member.email}
                      onChange={(e) => {
                        const val = e.target.value;
                        setMembers((prev) =>
                          prev.map((m, i) => (i === idx ? { ...m, email: val } : m))
                        );
                      }}
                      placeholder={
                        idx === 0
                          ? 'Student 1 Email ID *'
                          : `Student ${idx + 1} Email ID (optional)`
                      }
                      aria-label={`Student ${idx + 1} Email ID`}
                      className="w-full min-h-10 px-3 rounded-[9px] bg-white/[0.07] border border-white/[0.09] text-[13px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
                    />
                    <input
                      type="tel"
                      required={idx === 0}
                      inputMode="tel"
                      maxLength={24}
                      autoComplete="tel"
                      value={member.mobile}
                      onChange={(e) => {
                        const val = e.target.value;
                        setMembers((prev) =>
                          prev.map((m, i) => (i === idx ? { ...m, mobile: val } : m))
                        );
                      }}
                      placeholder={
                        idx === 0
                          ? 'Student 1 Mobile Number *'
                          : `Student ${idx + 1} Mobile Number (optional)`
                      }
                      aria-label={`Student ${idx + 1} Mobile Number`}
                      className="w-full min-h-10 px-3 rounded-[9px] bg-white/[0.07] border border-white/[0.09] text-[13px] text-on-surface font-mono focus:border-[#0A84FF] focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-[10px] bg-danger/10 border border-danger/35 px-3 py-2 text-[12.5px] text-danger flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="apple-btn-primary min-h-11 px-5 rounded-[12px] text-[14.5px] font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-2 mt-1"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 motion-safe:animate-spin" />
                  <span>Submitting Registration…</span>
                </>
              ) : (
                <span>Submit Team Registration</span>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
