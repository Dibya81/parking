import type { PartnerStatus } from '../../../../shared/types';

/** Partner status transitions (Section 06/07: onboarding -> active on KYC approval). */
const ALLOWED_TRANSITIONS: Record<PartnerStatus, readonly PartnerStatus[]> = {
  onboarding: ['active'],
  active: ['suspended'],
  suspended: ['active'],
};

export function canTransitionPartner(from: PartnerStatus, to: PartnerStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}
