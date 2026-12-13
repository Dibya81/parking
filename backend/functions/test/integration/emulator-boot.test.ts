import { describe, expect, it } from 'vitest';

/**
 * Phase 0 smoke test: proves this suite is actually running inside
 * `firebase emulators:exec`, not against a real project. Real
 * integration tests against Firestore/Auth/Storage emulators are added
 * as each phase introduces the repositories and functions they exercise.
 */
describe('emulator boot', () => {
  it('runs with the Firestore and Auth emulators pointed at local hosts', () => {
    expect(process.env.FIRESTORE_EMULATOR_HOST).toBeTruthy();
    expect(process.env.FIREBASE_AUTH_EMULATOR_HOST).toBeTruthy();
  });
});
