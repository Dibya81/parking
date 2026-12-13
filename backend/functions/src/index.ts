import { initializeApp } from 'firebase-admin/app';

initializeApp();

/**
 * Cloud Functions entry point. Each phase of the build guide adds its own
 * exports here, grouped by app (api/auth, api/driver, api/partner,
 * api/attendant, api/admin), plus webhooks, triggers, scheduled jobs and
 * tasks.
 */
export { onBeforeUserCreated, onBeforeUserSignedIn } from './triggers/auth';
export { bootstrapSession, updateProfile, recordConsent } from './api/auth';
export { inviteMember, removeMember, inviteAttendant, removeAttendant } from './api/partner/invites';
