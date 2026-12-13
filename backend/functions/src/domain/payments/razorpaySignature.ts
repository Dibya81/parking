import { createHmac, timingSafeEqual } from 'node:crypto';

function safeEqualHex(expectedHex: string, actualHex: string): boolean {
  try {
    const expected = Buffer.from(expectedHex, 'hex');
    const actual = Buffer.from(actualHex, 'hex');
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

/**
 * Non-negotiable rule: verify the Razorpay payment signature on confirm.
 * Per Razorpay's documented formula: hmac_sha256(order_id + "|" + payment_id, key_secret).
 */
export function verifyRazorpayPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string,
  keySecret: string,
): boolean {
  const expected = createHmac('sha256', keySecret).update(`${orderId}|${paymentId}`).digest('hex');
  return safeEqualHex(expected, signature);
}

/**
 * Non-negotiable rule: verify the Razorpay webhook signature on every
 * webhook. Per Razorpay's documented formula: hmac_sha256(raw_body, webhook_secret).
 */
export function verifyRazorpayWebhookSignature(rawBody: string, signature: string, webhookSecret: string): boolean {
  const expected = createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
  return safeEqualHex(expected, signature);
}
