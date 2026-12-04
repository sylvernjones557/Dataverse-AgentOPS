import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Database,
  Eye,
  EyeOff,
  FileText,
  History,
  KeyRound,
  Pencil,
  Plus,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { AppleModal } from '../components/AppleModal';
import { useEvaluation } from '../context/EvaluationContext';
import { JUDGE_IDS, Judge, JudgeId, ProblemStatement } from '../types/evaluation';

export function SettingsView() {
  const {
    publicConfig,
    updatePublicEventConfig,
    setRoundDuration,
    judges,
    updateJudgeAccount,
    problemStatements,
    createProblemStatement,
    updateProblemStatement,
    deleteProblemStatement,
    allocationHistory,
    auditLogs,
    seedSampleEventData,
    teams,
    showToast,
  } = useEvaluation();

  const [tab, setTab] = useState<'problems' | 'judges' | 'event' | 'audit'>(
    'problems'
  );

  // Event Config Form
  const [eventTitle, setEventTitle] = useState(publicConfig.eventTitle);
  const [eventSubtitle, setEventSubtitle] = useState(publicConfig.eventSubtitle);
  const [description, setDescription] = useState(publicConfig.description);
  const [dateLabel, setDateLabel] = useState(publicConfig.dateLabel);
  const [timeLabel, setTimeLabel] = useState(publicConfig.timeLabel);
  const [venue, setVenue] = useState(publicConfig.venue);
  const [eventStartIso, setEventStartIso] = useState(publicConfig.eventStartIso);
  const [eventEndIso, setEventEndIso] = useState(publicConfig.eventEndIso);
  const [r1Duration, setR1Duration] = useState(
    publicConfig.round1DurationMinutes || 30
  );
  const [r2Duration, setR2Duration] = useState(
    publicConfig.round2DurationMinutes || 45
  );

  useEffect(() => {
    setEventTitle(publicConfig.eventTitle);
    setEventSubtitle(publicConfig.eventSubtitle);
    setDescription(publicConfig.description);
    setDateLabel(publicConfig.dateLabel);
    setTimeLabel(publicConfig.timeLabel);
    setVenue(publicConfig.venue);
    setEventStartIso(publicConfig.eventStartIso);
    setEventEndIso(publicConfig.eventEndIso);
    setR1Duration(publicConfig.round1DurationMinutes || 30);
    setR2Duration(publicConfig.round2DurationMinutes || 45);
  }, [publicConfig]);

  // Judge Editors
  const [judgeDrafts, setJudgeDrafts] = useState<Record<JudgeId, Judge>>({
    j1: judges.find((j) => j.id === 'j1') ?? judges[0],
    j2: judges.find((j) => j.id === 'j2') ?? judges[1] ?? judges[0],
    j3: judges.find((j) => j.id === 'j3') ?? judges[2] ?? judges[0],
  });
  const [judgePasswords, setJudgePasswords] = useState<
    Record<JudgeId, { newPassword: string; previousPassword: string; show: boolean }>
  >({
    j1: { newPassword: '', previousPassword: '', show: false },
    j2: { newPassword: '', previousPassword: '', show: false },
    j3: { newPassword: '', previousPassword: '', show: false },
  });
  const [savingJudgeId, setSavingJudgeId] = useState<JudgeId | null>(null);

  useEffect(() => {
    const j1 = judges.find((j) => j.id === 'j1');
    const j2 = judges.find((j) => j.id === 'j2');
    const j3 = judges.find((j) => j.id === 'j3');
    setJudgeDrafts((prev) => ({
      j1: j1 ?? prev.j1,
      j2: j2 ?? prev.j2,
      j3: j3 ?? prev.j3,
    }));
  }, [judges]);

  // Problem Statement Modal
  const [probModalOpen, setProbModalOpen] = useState(false);
  const [editingProblem, setEditingProblem] = useState<ProblemStatement | null>(
    null
  );
  const [probTitle, setProbTitle] = useState('');
  const [probDomain, setProbDomain] = useState('');
  const [probDesc, setProbDesc] = useState('');
  const [seeding, setSeeding] = useState(false);
  const [problemToDelete, setProblemToDelete] = useState<ProblemStatement | null>(
    null
  );
  const [deletingProblem, setDeletingProblem] = useState(false);

  const chitUsageCount = (prob: ProblemStatement) =>
    prob.assignedTeamIds?.length ?? (prob.assignedTeamId ? 1 : 0);

  const openCreateProblem = () => {
    setEditingProblem(null);
    setProbTitle('');
    setProbDomain('AI Agents');
    setProbDesc('');
    setProbModalOpen(true);
  };

  const openEditProblem = (prob: ProblemStatement) => {
    setEditingProblem(prob);
    setProbTitle(prob.title);
    setProbDomain(prob.domain);
    setProbDesc(prob.description);
    setProbModalOpen(true);
  };

  const handleSaveProblem = async () => {
    if (!probTitle.trim()) {
      showToast('Problem title is required.', 'warning');
      return;
    }
    try {
      if (editingProblem) {
        await updateProblemStatement(editingProblem.code, {
          title: probTitle,
          domain: probDomain,
          description: probDesc,
        });
      } else {
        await createProblemStatement({
          title: probTitle,
          domain: probDomain,
          description: probDesc,
        });
      }
      setProbModalOpen(false);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not save problem statement.',
        'warning'
      );
    }
  };

  const handleDeleteProblem = async () => {
    if (!problemToDelete) return;
    setDeletingProblem(true);
    try {
      await deleteProblemStatement(problemToDelete.code);
      setProblemToDelete(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not delete problem statement.',
        'warning'
      );
    } finally {
      setDeletingProblem(false);
    }
  };

  return (
    <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-9 max-w-6xl w-full flex flex-col gap-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[26px] lg:text-[32px] leading-[32px] lg:leading-[38px] tracking-[-0.025em] font-semibold text-on-surface">
            Event &amp; Panel Settings
          </h1>
          <p className="text-[14px] lg:text-[15px] text-text-secondary">
            Manage problem statements, 1–3 active judges, DATAVERSE public landing config, and immutable audit logs.
          </p>
        </div>

        {teams.length === 0 && problemStatements.length === 0 && (
          <button
            type="button"
            disabled={seeding}
            onClick={async () => {
              setSeeding(true);
              try {
                await seedSampleEventData();
              } finally {
                setSeeding(false);
              }
            }}
            className="apple-btn-secondary inline-flex items-center gap-2 min-h-10 px-4 rounded-[11px] text-[13px] font-medium whitespace-nowrap disabled:opacity-50"
          >
            <Database className="w-4 h-4 text-[#0A84FF]" />
            <span>{seeding ? 'Loading CSV Teams...' : 'Load CSV Event Teams & Problems'}</span>
          </button>
        )}
      </section>

      {/* Segmented Section Tabs */}
      <div
        className="flex items-center overflow-x-auto no-scrollbar bg-white/[0.07] border border-white/[0.06] rounded-[11px] p-[3px] w-full sm:w-fit"
        role="tablist"
      >
        {[
          { id: 'problems', label: 'Problem Statements', icon: FileText },
          { id: 'judges', label: 'Judge Accounts', icon: UserCheck },
          { id: 'event', label: 'Public Event Config', icon: Calendar },
          { id: 'audit', label: 'Audit & Chit Logs', icon: History },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-[8px] text-[13px] font-medium whitespace-nowrap shrink-0 transition-all ${
                active
                  ? 'bg-[#3A3A3C] text-white shadow-[0_1px_2px_rgba(0,0,0,0.45)]'
                  : 'text-text-secondary hover:text-on-surface'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Problem Statements */}
      {tab === 'problems' && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[19px] font-semibold text-on-surface">
                Problem Statement Bank ({problemStatements.length})
              </h2>
              <p className="text-[13px] text-text-secondary">
                Unique codes (AP-01, AP-02...) are generated atomically. Assign chits to teams from Teams &amp; Chits.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateProblem}
              className="apple-btn-primary inline-flex items-center gap-1.5 min-h-10 px-4 rounded-[11px] text-[13px] font-semibold whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add Problem Statement</span>
            </button>
          </div>

          {problemStatements.length === 0 ? (
            <div className="apple-card rounded-[20px] p-10 text-center flex flex-col items-center gap-2">
              <p className="text-[16px] font-semibold text-on-surface">
                No Problem Statements Created
              </p>
              <p className="text-[13.5px] text-text-secondary max-w-md">
                Add problem statements to generate AP-01, AP-02 codes ready for physical chit draws.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {problemStatements.map((prob) => (
                <article
                  key={prob.code}
                  className="apple-card rounded-[18px] p-5 flex flex-col justify-between gap-3"
                >
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[13px] font-semibold text-[#64D2FF] bg-[#0A84FF]/15 px-2.5 py-0.5 rounded-[7px] border border-[#0A84FF]/25">
                          {prob.code}
                        </span>
                        <span className="text-[12px] font-medium text-text-secondary">
                          {prob.domain}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditProblem(prob)}
                          className="p-1.5 rounded-[8px] text-text-secondary hover:text-on-surface hover:bg-white/[0.08]"
                          aria-label={`Edit ${prob.code}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setProblemToDelete(prob)}
                          className="p-1.5 rounded-[8px] text-text-secondary hover:text-danger hover:bg-danger/10"
                          aria-label={`Delete ${prob.code}`}
                          title={
                            chitUsageCount(prob) > 0
                              ? `Delete ${prob.code} — will unassign ${chitUsageCount(prob)} team(s)`
                              : `Delete ${prob.code}`
                          }
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <h3 className="text-[16px] font-semibold text-on-surface tracking-[-0.01em]">
                      {prob.title}
                    </h3>
                    <p className="text-[13px] text-text-secondary leading-relaxed">
                      {prob.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between text-[12px]">
                    <span className="text-text-secondary">Chit Allocation</span>
                    {chitUsageCount(prob) > 0 ? (
                      <span className="font-mono font-medium text-success">
                        Used by {chitUsageCount(prob)} team{chitUsageCount(prob) === 1 ? '' : 's'}
                      </span>
                    ) : (
                      <span className="text-text-secondary">Available</span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Tab 2: Judges & Admins */}
      {tab === 'judges' && (
        <section className="flex flex-col gap-6">
          <div className="apple-card rounded-[16px] px-4 py-3 border border-[#64D2FF]/25 bg-[#64D2FF]/5 flex flex-col gap-1 text-[13px] text-text-secondary">
            <p className="font-medium text-on-surface">
              Dynamic Judge Portal Control &amp; Active Safeguard
            </p>
            <p>
              Setting any Judge seat to <span className="text-on-surface font-medium">Inactive</span> and saving immediately disables that judge&apos;s portal access and dynamically removes their columns from all Excel/PDF reports, printable views, and score averages. Judge login on all seats is also gated so Judges can only log in while an Event Admin is currently logged in on a device.
            </p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {JUDGE_IDS.map((jid, idx) => {
              const draft = judgeDrafts[jid];
              const pwdState = judgePasswords[jid];
              if (!draft) return null;
              const liveJudge = judges.find((j) => j.id === jid);
              const isProvisioned = Boolean(liveJudge?.uid);
              return (
                <article
                  key={jid}
                  className="apple-card rounded-[20px] p-6 flex flex-col gap-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[12px] font-medium text-[#0A84FF]">
                        Judge Seat {idx + 1} · {jid.toUpperCase()}
                      </p>
                      <h2 className="text-[18px] font-semibold text-on-surface">
                        {draft.name}
                      </h2>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span className="text-[12px] font-medium text-text-secondary">
                        {draft.active ? 'Active' : 'Inactive'}
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={draft.active}
                        aria-label={`Toggle ${draft.name} active`}
                        onClick={() =>
                          setJudgeDrafts((prev) => ({
                            ...prev,
                            [jid]: { ...prev[jid], active: !prev[jid].active },
                          }))
                        }
                        className={`relative inline-flex h-[24px] w-[42px] shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                          draft.active ? 'bg-success' : 'bg-[#3A3A3C]'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-[20px] w-[20px] transform rounded-full bg-white shadow transition ${
                            draft.active ? 'translate-x-[18px]' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1">
                      <span className="text-[12px] font-medium text-text-secondary">
                        Full Name
                      </span>
                      <input
                        type="text"
                        value={draft.name}
                        onChange={(e) =>
                          setJudgeDrafts((prev) => ({
                            ...prev,
                            [jid]: { ...prev[jid], name: e.target.value },
                          }))
                        }
                        className="min-h-10 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[13.5px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[12px] font-medium text-text-secondary">
                        Short Name
                      </span>
                      <input
                        type="text"
                        value={draft.shortName}
                        onChange={(e) =>
                          setJudgeDrafts((prev) => ({
                            ...prev,
                            [jid]: { ...prev[jid], shortName: e.target.value },
                          }))
                        }
                        className="min-h-10 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[13.5px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
                      />
                    </label>
                  </div>

                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-medium text-text-secondary">
                      Role / Title
                    </span>
                    <input
                      type="text"
                      value={draft.role}
                      onChange={(e) =>
                        setJudgeDrafts((prev) => ({
                          ...prev,
                          [jid]: { ...prev[jid], role: e.target.value },
                        }))
                      }
                      className="min-h-10 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[13.5px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
                    />
                  </label>

                  <div className="pt-3 border-t border-white/[0.08] flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-on-surface">
                        <KeyRound className="w-3.5 h-3.5 text-[#0A84FF]" />
                        Judge Sign-In Credentials
                      </span>
                      <span
                        className={`text-[12px] font-medium ${
                          isProvisioned ? 'text-success' : 'text-warning'
                        }`}
                      >
                        {isProvisioned
                          ? 'Credentials Provisioned'
                          : 'Password Not Set'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1">
                        <span className="text-[12px] font-medium text-text-secondary">
                          Username
                        </span>
                        <input
                          type="text"
                          autoCapitalize="none"
                          autoCorrect="off"
                          value={draft.username ?? ''}
                          onChange={(e) =>
                            setJudgeDrafts((prev) => ({
                              ...prev,
                              [jid]: {
                                ...prev[jid],
                                username: e.target.value
                                  .toLowerCase()
                                  .replace(/[^a-z0-9._-]/g, ''),
                              },
                            }))
                          }
                          placeholder={`judge${idx + 1}`}
                          className="min-h-10 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] font-mono text-[13.5px] text-on-surface placeholder:text-[#98989D] focus:border-[#0A84FF] focus:outline-none"
                        />
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="text-[12px] font-medium text-text-secondary">
                          {isProvisioned ? 'New Password (optional)' : 'Set Password (min 6 chars)'}
                        </span>
                        <div className="relative">
                          <input
                            type={pwdState.show ? 'text' : 'password'}
                            value={pwdState.newPassword}
                            onChange={(e) =>
                              setJudgePasswords((prev) => ({
                                ...prev,
                                [jid]: { ...prev[jid], newPassword: e.target.value },
                              }))
                            }
                            placeholder={isProvisioned ? 'Leave blank to keep' : 'Enter password'}
                            className="w-full min-h-10 pl-3 pr-9 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[13.5px] text-on-surface placeholder:text-[#98989D] focus:border-[#0A84FF] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setJudgePasswords((prev) => ({
                                ...prev,
                                [jid]: { ...prev[jid], show: !prev[jid].show },
                              }))
                            }
                            aria-label={pwdState.show ? 'Hide password' : 'Show password'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-on-surface"
                          >
                            {pwdState.show ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </label>
                    </div>

                    {isProvisioned && pwdState.newPassword.trim().length > 0 && (
                      <label className="flex flex-col gap-1">
                        <span className="text-[12px] font-medium text-text-secondary">
                          Current Password (required to update existing login)
                        </span>
                        <input
                          type={pwdState.show ? 'text' : 'password'}
                          value={pwdState.previousPassword}
                          onChange={(e) =>
                            setJudgePasswords((prev) => ({
                              ...prev,
                              [jid]: {
                                ...prev[jid],
                                previousPassword: e.target.value,
                              },
                            }))
                          }
                          placeholder="Enter existing password"
                          className="min-h-10 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[13.5px] text-on-surface placeholder:text-[#98989D] focus:border-[#0A84FF] focus:outline-none"
                        />
                      </label>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="text-[12px] text-text-secondary">
                      Judge signs in with username <span className="font-mono text-on-surface">{draft.username || `judge${idx + 1}`}</span>
                    </span>
                    <button
                      type="button"
                      disabled={savingJudgeId === jid}
                      onClick={async () => {
                        setSavingJudgeId(jid);
                        try {
                          await updateJudgeAccount(jid, {
                            name: draft.name,
                            shortName: draft.shortName,
                            role: draft.role,
                            username: draft.username || `judge${idx + 1}`,
                            active: draft.active,
                            newPassword: pwdState.newPassword,
                            previousPassword: pwdState.previousPassword,
                          });
                          setJudgePasswords((prev) => ({
                            ...prev,
                            [jid]: { newPassword: '', previousPassword: '', show: false },
                          }));
                        } finally {
                          setSavingJudgeId(null);
                        }
                      }}
                      className="apple-btn-primary min-h-10 px-4 rounded-[11px] text-[13px] font-semibold whitespace-nowrap disabled:opacity-50"
                    >
                      {savingJudgeId === jid
                        ? 'Saving...'
                        : pwdState.newPassword.trim()
                        ? `Save & Provision Judge ${idx + 1}`
                        : `Save Judge ${idx + 1}`}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Tab 3: Public Event Config */}
      {tab === 'event' && (
        <section className="apple-card rounded-[20px] p-6 flex flex-col gap-4 max-w-3xl">
          <h2 className="text-[19px] font-semibold text-on-surface">
            Public Landing Page Metadata (DATAVERSE — AGENTOPS)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-text-secondary">
                Event Title
              </span>
              <input
                type="text"
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                className="min-h-10 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-text-secondary">
                Venue
              </span>
              <input
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                className="min-h-10 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium text-text-secondary">
              Subtitle
            </span>
            <input
              type="text"
              value={eventSubtitle}
              onChange={(e) => setEventSubtitle(e.target.value)}
              className="min-h-10 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium text-text-secondary">
              Event Description
            </span>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="p-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-text-secondary">
                Date Display Label
              </span>
              <input
                type="text"
                value={dateLabel}
                onChange={(e) => setDateLabel(e.target.value)}
                className="min-h-10 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-text-secondary">
                Time Display Label
              </span>
              <input
                type="text"
                value={timeLabel}
                onChange={(e) => setTimeLabel(e.target.value)}
                className="min-h-10 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-text-secondary">
                Countdown Start ISO
              </span>
              <input
                type="text"
                value={eventStartIso}
                onChange={(e) => setEventStartIso(e.target.value)}
                className="font-mono min-h-10 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[13px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-text-secondary">
                Countdown End ISO
              </span>
              <input
                type="text"
                value={eventEndIso}
                onChange={(e) => setEventEndIso(e.target.value)}
                className="font-mono min-h-10 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[13px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-white/[0.08]">
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-text-secondary">
                Round 1 Time Allowance (minutes)
              </span>
              <input
                type="number"
                min={1}
                max={360}
                value={r1Duration}
                onChange={(e) => setR1Duration(Number(e.target.value))}
                onBlur={() => void setRoundDuration('round1', r1Duration)}
                className="min-h-10 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-medium text-text-secondary">
                Round 2 Time Allowance (minutes)
              </span>
              <input
                type="number"
                min={1}
                max={360}
                value={r2Duration}
                onChange={(e) => setR2Duration(Number(e.target.value))}
                onBlur={() => void setRoundDuration('round2', r2Duration)}
                className="min-h-10 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
              />
            </label>
          </div>
          <p className="text-[12px] text-text-secondary">
            Saved on blur. These values become the live countdown on the public landing page
            when you start each round from Overview.
          </p>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() =>
                updatePublicEventConfig({
                  eventTitle,
                  eventSubtitle,
                  description,
                  dateLabel,
                  timeLabel,
                  venue,
                  eventStartIso,
                  eventEndIso,
                })
              }
              className="apple-btn-primary min-h-10 px-5 rounded-[11px] text-[14px] font-semibold"
            >
              Save Event Details
            </button>
          </div>
        </section>
      )}

      {/* Tab 4: Append-Only Audit & Allocation History */}
      {tab === 'audit' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <article className="apple-card rounded-[20px] p-6 flex flex-col gap-3">
            <h2 className="text-[18px] font-semibold text-on-surface">
              Governance Audit Trail ({auditLogs.length})
            </h2>
            <p className="text-[12.5px] text-text-secondary">
              Append-only record of admin changes, judge sign-ins and evaluation activity, chit assignments, shortlist changes, and round lifecycle events.
            </p>
            {auditLogs.length === 0 ? (
              <p className="text-[13px] text-text-secondary py-4">
                No audit events recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.08]">
                {auditLogs.map((entry) => (
                  <div key={entry.id} className="py-3 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[12px] font-semibold text-[#64D2FF]">
                        {entry.action}
                      </span>
                      <span className="text-[11.5px] text-text-secondary">
                        {entry.actorEmail}
                      </span>
                    </div>
                    <p className="text-[13.5px] text-on-surface">{entry.reason}</p>
                    {entry.details && (
                      <p className="text-[12px] text-text-secondary">{entry.details}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </article>

          <article className="apple-card rounded-[20px] p-6 flex flex-col gap-3">
            <h2 className="text-[18px] font-semibold text-on-surface">
              Chit Allocation History ({allocationHistory.length})
            </h2>
            <p className="text-[12.5px] text-text-secondary">
              Immutable log of every problem statement assignment and reassignment.
            </p>
            {allocationHistory.length === 0 ? (
              <p className="text-[13px] text-text-secondary py-4">
                No problem assignments recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.08]">
                {allocationHistory.map((item) => (
                  <div key={item.id} className="py-3 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[13px] font-semibold text-[#0A84FF]">
                        {item.teamId}:{' '}
                        {item.previousProblemCode || 'Unassigned'} →{' '}
                        {item.newProblemCode || 'Cleared'}
                      </span>
                      <span className="text-[11.5px] text-text-secondary">
                        {item.actorEmail}
                      </span>
                    </div>
                    <p className="text-[13px] text-text-secondary">{item.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </article>
        </section>
      )}

      {/* Problem Statement Modal */}
      <AppleModal
        open={probModalOpen}
        onClose={() => setProbModalOpen(false)}
        labelledBy="prob-modal-title"
        maxWidthClass="max-w-lg"
      >
        <div className="flex items-center justify-between">
          <h2
            id="prob-modal-title"
            className="text-[19px] font-semibold text-on-surface"
          >
            {editingProblem
              ? `Edit ${editingProblem.code}`
              : 'New Problem Statement'}
          </h2>
          <button
            type="button"
            onClick={() => setProbModalOpen(false)}
            aria-label="Close problem modal"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-text-secondary hover:text-on-surface hover:bg-white/[0.08]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-text-secondary">
            Title
          </span>
          <input
            type="text"
            value={probTitle}
            onChange={(e) => setProbTitle(e.target.value)}
            placeholder="Autonomous Incident Triage Orchestrator"
            className="min-h-10 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-text-secondary">
            Domain / Track
          </span>
          <input
            type="text"
            value={probDomain}
            onChange={(e) => setProbDomain(e.target.value)}
            placeholder="DevOps & SRE"
            className="min-h-10 px-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-text-secondary">
            Statement Brief
          </span>
          <textarea
            rows={4}
            value={probDesc}
            onChange={(e) => setProbDesc(e.target.value)}
            placeholder="Describe problem requirements, constraints, and evaluation expectations..."
            className="p-3 rounded-[10px] bg-white/[0.07] border border-white/[0.09] text-[14px] text-on-surface focus:border-[#0A84FF] focus:outline-none"
          />
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setProbModalOpen(false)}
            className="apple-btn-secondary min-h-10 px-4 rounded-[11px] text-[14px] font-medium"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSaveProblem}
            className="apple-btn-primary min-h-10 px-5 rounded-[11px] text-[14px] font-semibold whitespace-nowrap"
          >
            {editingProblem ? 'Save Changes' : 'Create Statement'}
          </button>
        </div>
      </AppleModal>

      {/* Delete Problem Statement Confirmation */}
      <AppleModal
        open={Boolean(problemToDelete)}
        onClose={() => setProblemToDelete(null)}
        maxWidthClass="max-w-md"
      >
        {problemToDelete && (
          <>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[19px] font-semibold text-on-surface">
                Delete Problem Statement?
              </h2>
              <button
                type="button"
                onClick={() => setProblemToDelete(null)}
                aria-label="Close modal"
                className="p-2 rounded-[8px] text-text-secondary hover:text-on-surface hover:bg-white/[0.08]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-[12px] bg-danger/10 border border-danger/30 p-3 flex items-start gap-2 text-danger text-[12.5px]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                This permanently deletes{' '}
                <strong>
                  {problemToDelete.code} — {problemToDelete.title}
                </strong>
                . This cannot be undone.
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setProblemToDelete(null)}
                className="apple-btn-secondary min-h-10 px-4 rounded-[11px] text-[14px] font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingProblem}
                onClick={handleDeleteProblem}
                className="min-h-10 px-5 rounded-[11px] text-[14px] font-semibold bg-danger text-white hover:opacity-90 disabled:opacity-50"
              >
                {deletingProblem ? 'Deleting...' : 'Delete Statement'}
              </button>
            </div>
          </>
        )}
      </AppleModal>
    </main>
  );
}
