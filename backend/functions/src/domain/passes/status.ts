import type { PassStatus } from '../../../../shared/types';

const ALLOWED_TRANSITIONS: Record<PassStatus, readonly PassStatus[]> = {
  active: ['expired', 'revoked'],
  expired: [],
  revoked: [],
};

export function canTransitionPass(from: PassStatus, to: PassStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}
