import { Mail, Phone, User, Users, X } from 'lucide-react';
import { ProblemStatement, Team } from '../types/evaluation';
import { getTeamMemberContacts } from '../utils/teamContacts';
import { AppleModal } from './AppleModal';

interface TeamMemberContactsListProps {
  team: Team;
  compact?: boolean;
}

export function TeamMemberContactsList({
  team,
  compact = false,
}: TeamMemberContactsListProps) {
  const contacts = getTeamMemberContacts(team);

  if (contacts.length === 0) {
    return (
      <p className="text-[13px] text-text-secondary mt-1.5 no-print">
        Members: None recorded
      </p>
    );
  }

  return (
    <div className="mt-3 no-print">
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary flex items-center gap-1.5 mb-2">
        <Users className="w-3.5 h-3.5 text-[#64D2FF]" />
        <span>Team Members &amp; Contact Details ({contacts.length})</span>
      </p>
      <div
        className={`grid gap-2 ${
          compact
            ? 'grid-cols-1'
            : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
        }`}
      >
        {contacts.map((member, idx) => (
          <div
            key={`${team.id}-member-${idx}`}
            className="rounded-[12px] bg-white/[0.045] border border-white/[0.08] px-3 py-2.5 flex flex-col gap-1 min-w-0"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <User className="w-3.5 h-3.5 text-[#64D2FF] shrink-0" />
              <span className="text-[13.5px] font-medium text-on-surface truncate">
                {member.name}
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-[12px] text-text-secondary min-w-0">
              <Mail className="w-3 h-3 text-[#98989D] shrink-0" />
              {member.email ? (
                <a
                  href={`mailto:${member.email}`}
                  className="text-[#64D2FF] hover:underline truncate"
                  title={member.email}
                >
                  {member.email}
                </a>
              ) : (
                <span className="text-[#8E8E93] italic">Email not provided</span>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-[12px] text-text-secondary min-w-0">
              <Phone className="w-3 h-3 text-[#98989D] shrink-0" />
              {member.mobile ? (
                <a
                  href={`tel:${member.mobile}`}
                  className="font-mono text-on-surface/90 hover:text-white truncate"
                >
                  {member.mobile}
                </a>
              ) : (
                <span className="text-[#8E8E93] italic">Mobile not provided</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface TeamOverviewModalProps {
  team: Team | null;
  problem?: ProblemStatement;
  onClose: () => void;
  onOpenEvaluation?: (team: Team) => void;
  evaluationLabel?: string;
}

export function TeamOverviewModal({
  team,
  problem,
  onClose,
  onOpenEvaluation,
  evaluationLabel = 'Open Evaluation',
}: TeamOverviewModalProps) {
  return (
    <AppleModal
      open={Boolean(team)}
      onClose={onClose}
      maxWidthClass="max-w-xl"
    >
      {team && (
        <div className="no-print flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[13px] font-semibold text-[#64D2FF]">
                  {team.id}
                </span>
                <span className="font-mono text-[11.5px] text-text-secondary bg-white/[0.06] px-2 py-0.5 rounded-[6px] border border-white/[0.08]">
                  {team.problemCode || 'No Chit Assigned'}
                </span>
                <span className="text-[11.5px] font-medium text-text-secondary">
                  · {team.registrationStatus}
                </span>
                <span className="text-[11px] font-mono text-[#98989D]">
                  · {team.applicationType === 'on_spot' ? 'On-Spot' : 'Online'}
                </span>
              </div>
              <h2 className="text-[21px] font-semibold text-on-surface mt-1.5">
                {team.name}
              </h2>
              {(team.collegeName || team.departmentName) && (
                <p className="text-[13px] text-[#98989D] mt-0.5">
                  {team.collegeName || '—'}
                  {team.departmentName ? ` · ${team.departmentName}` : ''}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close team overview"
              className="p-2 rounded-[8px] text-text-secondary hover:text-on-surface hover:bg-white/[0.08] shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {problem && (
            <div className="rounded-[12px] bg-white/[0.04] border border-white/[0.08] px-3.5 py-2.5 text-[12.5px] text-text-secondary">
              <span className="font-mono font-semibold text-[#64D2FF]">
                {problem.code}:
              </span>{' '}
              <span className="text-on-surface font-medium">{problem.title}</span>
            </div>
          )}

          <TeamMemberContactsList team={team} compact />

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="apple-btn-secondary min-h-10 px-4 rounded-[11px] text-[13.5px] font-medium"
            >
              Close
            </button>
            {onOpenEvaluation && (
              <button
                type="button"
                onClick={() => {
                  const target = team;
                  onClose();
                  onOpenEvaluation(target);
                }}
                className="apple-btn-primary min-h-10 px-4 rounded-[11px] text-[13.5px] font-semibold"
              >
                {evaluationLabel}
              </button>
            )}
          </div>
        </div>
      )}
    </AppleModal>
  );
}
