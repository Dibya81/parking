import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../../../src/domain/payments/razorpaySignature';

describe('verifyRazorpayPaymentSignature', () => {
  const secret = 'test_key_secret';
  const orderId = 'order_abc123';
  const paymentId = 'pay_xyz789';
  const validSignature = createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');

  it('accepts a correctly computed signature', () => {
    expect(verifyRazorpayPaymentSignature(orderId, paymentId, validSignature, secret)).toBe(true);
  });

  it('rejects a tampered payment id', () => {
    expect(verifyRazorpayPaymentSignature(orderId, 'pay_other', validSignature, secret)).toBe(false);
  });

  it('rejects the wrong secret', () => {
    expect(verifyRazorpayPaymentSignature(orderId, paymentId, validSignature, 'wrong')).toBe(false);
  });

  it('rejects a malformed signature without throwing', () => {
    expect(verifyRazorpayPaymentSignature(orderId, paymentId, 'not-hex-!!', secret)).toBe(false);
  });
});

describe('verifyRazorpayWebhookSignature', () => {
  const secret = 'webhook_secret';
  const rawBody = '{"event":"payment.captured"}';
  const validSignature = createHmac('sha256', secret).update(rawBody).digest('hex');

  it('accepts a correctly computed signature', () => {
    expect(verifyRazorpayWebhookSignature(rawBody, validSignature, secret)).toBe(true);
  });

  it('rejects a body that does not match the signature', () => {
    expect(verifyRazorpayWebhookSignature('{"event":"tampered"}', validSignature, secret)).toBe(false);
  });
});
