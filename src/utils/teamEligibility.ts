import { Team } from '../types/evaluation';

export function normalizeRegistrationText(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function collegeDepartmentKey(collegeName: string, departmentName: string): string {
  return `${normalizeRegistrationText(collegeName)}::${normalizeRegistrationText(departmentName)}`;
}

export function isTeamEligible(team: Pick<Team, 'registrationStatus' | 'reviewStatus'>): boolean {
  return (
    team.registrationStatus !== 'Withdrawn' &&
    team.reviewStatus !== 'pending' &&
    team.reviewStatus !== 'rejected'
  );
}
