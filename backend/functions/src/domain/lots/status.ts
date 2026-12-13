import type { LotStatus } from '../../../../shared/types';

/** Allowed lot status transitions (Section 06/07: createLot -> draft, reviewLot -> live|rejected). */
const ALLOWED_TRANSITIONS: Record<LotStatus, readonly LotStatus[]> = {
  draft: ['pending_review'],
  pending_review: ['live', 'rejected'],
  live: ['suspended'],
  suspended: ['live'],
  rejected: ['draft'],
};

export function canTransitionLot(from: LotStatus, to: LotStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}
