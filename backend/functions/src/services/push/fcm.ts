import { getMessaging } from 'firebase-admin/messaging';

/**
 * Uses the function's own default service-account credentials (no
 * Secret Manager param needed, unlike Razorpay/MSG91) -- FCM is a
 * first-party Firebase product. Invalid/expired tokens are simply
 * skipped; pruning stale ones is a Phase 10 hardening concern, not
 * required for correctness here.
 */
export async function sendPushToTokens(
  tokens: string[],
  notification: { title: string; body: string },
  data: Record<string, string> = {},
): Promise<void> {
  if (tokens.length === 0) return;
  await getMessaging().sendEachForMulticast({ tokens, notification, data });
}
