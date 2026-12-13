import { getAuth } from 'firebase-admin/auth';
import type { AdminScope, Role } from '../../../../shared/types';

/**
 * Shape of every Firebase Auth custom claim set in this project (Section 05).
 * Membership detail (per-partner role, who invited whom) lives on
 * `partners/{id}/members`; claims only ever carry the ids needed for
 * security rules to check cheaply.
 */
export interface NilluClaims {
  role: Role;
  /** Partner ids this user belongs to, for role `partner`. */
  pids?: string[];
  /** Lot ids this attendant is assigned to, for role `attendant`. */
  lots?: string[];
  /** Admin scopes, for role `admin`. */
  scopes?: AdminScope[];
}

/** Firebase enforces a 1000-byte limit on custom claims (Section 05). */
const CLAIMS_BYTE_BUDGET = 900;

export async function setUserClaims(uid: string, claims: NilluClaims): Promise<void> {
  const json = JSON.stringify(claims);
  if (json.length > CLAIMS_BYTE_BUDGET) {
    throw new Error(
      `Custom claims for ${uid} are ${json.length} bytes, too close to Firebase's 1000-byte limit`,
    );
  }
  await getAuth().setCustomUserClaims(uid, claims);
}

export async function getUserClaims(uid: string): Promise<NilluClaims | undefined> {
  const user = await getAuth().getUser(uid);
  return user.customClaims as NilluClaims | undefined;
}
