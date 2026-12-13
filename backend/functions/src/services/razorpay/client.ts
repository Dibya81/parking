import Razorpay from 'razorpay';
import { isEmulator } from '../../config';

export interface RazorpayOrderResult {
  orderId: string;
  amountPaise: number;
  currency: string;
}

/**
 * Creates a Razorpay order for the client to pay against. Razorpay has no
 * sandbox reachable without real test keys, so in the emulator this
 * returns a deterministic fake order instead of making a network call --
 * every security-critical piece (signature verification on confirm and on
 * the webhook) still runs for real, this only stands in for the one call
 * that needs a live third-party account.
 */
export async function createRazorpayOrder(
  keyId: string,
  keySecret: string,
  amountPaise: number,
  receipt: string,
): Promise<RazorpayOrderResult> {
  if (isEmulator) {
    return { orderId: `order_emulator_${receipt}`, amountPaise, currency: 'INR' };
  }
  const client = new Razorpay({ key_id: keyId, key_secret: keySecret });
  const order = await client.orders.create({ amount: amountPaise, currency: 'INR', receipt });
  return { orderId: order.id, amountPaise: Number(order.amount), currency: order.currency };
}

export interface RazorpayRefundResult {
  refundId: string;
}

export async function createRazorpayRefund(
  keyId: string,
  keySecret: string,
  razorpayPaymentId: string,
  amountPaise: number,
): Promise<RazorpayRefundResult> {
  if (isEmulator) {
    return { refundId: `rfnd_emulator_${razorpayPaymentId}_${amountPaise}` };
  }
  const client = new Razorpay({ key_id: keyId, key_secret: keySecret });
  const refund = await client.payments.refund(razorpayPaymentId, { amount: amountPaise });
  return { refundId: refund.id };
}
