import { Team, TeamMemberContact } from '../types/evaluation';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_CHARS_REGEX = /^[0-9+\-\s()]+$/;

export function isValidStudentEmail(email: string): boolean {
  const clean = email.trim();
  return clean.length >= 3 && clean.length <= 200 && EMAIL_REGEX.test(clean);
}

export function isValidStudentMobile(mobile: string): boolean {
  const clean = mobile.trim();
  if (!clean || clean.length > 24 || !PHONE_CHARS_REGEX.test(clean)) {
    return false;
  }
  const digits = clean.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

export function sanitizeMemberContacts(
  contacts: TeamMemberContact[]
): TeamMemberContact[] {
  return contacts
    .map((c) => ({
      name: c.name.trim().slice(0, 100),
      email: c.email.trim().toLowerCase().slice(0, 200),
      mobile: c.mobile.trim().slice(0, 24),
    }))
    .filter((c) => Boolean(c.name || c.email || c.mobile))
    .slice(0, 3);
}

export function getTeamMemberContacts(team: Team): TeamMemberContact[] {
  if (team.memberContacts && team.memberContacts.length > 0) {
    return team.memberContacts.map((c, idx) => ({
      name: c.name || team.members[idx] || `Student ${idx + 1}`,
      email: c.email || '',
      mobile: c.mobile || '',
    }));
  }
  return team.members.map((name) => ({
    name,
    email: '',
    mobile: '',
  }));
}

export function formatTeamContactsText(team: Team, separator = ' | '): string {
  const withContact = getTeamMemberContacts(team).filter(
    (c) => Boolean(c.email.trim() || c.mobile.trim())
  );
  if (withContact.length === 0) return '—';
  return withContact
    .map((c) => {
      const parts = [c.email.trim(), c.mobile.trim()].filter(Boolean);
      return `${c.name}: ${parts.join(' · ')}`;
    })
    .join(separator);
}
