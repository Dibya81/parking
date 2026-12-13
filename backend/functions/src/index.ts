import { initializeApp } from 'firebase-admin/app';

initializeApp();

/**
 * Cloud Functions entry point. Each phase of the build guide adds its own
 * exports here, grouped by app (api/auth, api/driver, api/partner,
 * api/attendant, api/admin), plus webhooks, triggers, scheduled jobs and
 * tasks.
 */
export { onBeforeUserCreated, onBeforeUserSignedIn } from './triggers/auth';
export {
  bootstrapSession,
  updateProfile,
  recordConsent,
  exportMyData,
  deleteMyAccount,
} from './api/auth';
export {
  inviteMember,
  removeMember,
  inviteAttendant,
  removeAttendant,
} from './api/partner/invites';
export { startOnboarding, getKycUploadUrl, submitKyc } from './api/partner/onboarding';
export {
  createLot,
  updateLot,
  submitLotForReview,
  setPricing,
  setClosure,
} from './api/partner/lots';
export { reviewPartner, reviewLot } from './api/admin/review';
export { onLotWritten } from './triggers/firestore/onLotWritten';
export { searchLots, getLot, getQuote } from './api/driver/search';
export {
  createBooking,
  confirmPayment,
  cancelBooking,
  extendBooking,
  confirmExtensionPayment,
} from './api/driver/booking';
export { razorpayWebhook } from './webhooks/razorpay';
export { sweepHolds } from './scheduled/sweepHolds';
export { getPass } from './api/driver/pass';
export { registerDevice, rotateDeviceKey } from './api/partner/devices';
export { openShift, closeShift } from './api/attendant/shifts';
export {
  scanPass,
  checkIn,
  checkOut,
  lookupPlate,
  recordWalkIn,
  closeWalkIn,
  syncOfflineQueue,
} from './api/attendant/gates';
export { getPassPublicKey } from './http/passPublicKey';
export { anprIngest } from './http/anprIngest';
export { onBookingWritten } from './triggers/firestore/onBookingWritten';
export { payoutRun } from './scheduled/payoutRun';
export { getStatement } from './api/partner/statement';
export { raiseDispute, rateBooking } from './api/driver/dispute';
export {
  issueRefund,
  resolveDispute,
  suspendLot,
  suspendUser,
  setUserRole,
  adjustLedger,
  retryPayout,
} from './api/admin/support';
export { getOpsStats } from './api/admin/stats';
