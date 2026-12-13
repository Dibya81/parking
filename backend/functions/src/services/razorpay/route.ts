import Razorpay from 'razorpay';
import { isEmulator } from '../../config';

export interface RouteTransferResult {
  transferId: string;
}

/**
 * Route payouts need a linked account created during partner onboarding
 * (a separate Razorpay API call this phase does not implement -- Route
 * account creation needs business documents Razorpay verifies, out of
 * scope for this sandboxed build). The partner's submitted bank/UPI
 * details (`partner.payout`) stand in as the transfer destination; same
 * emulator-stub reasoning as the order/refund calls.
 */
export async function createRouteTransfer(
  keyId: string,
  keySecret: string,
  partnerId: string,
  amountPaise: number,
): Promise<RouteTransferResult> {
  if (isEmulator) {
    return { transferId: `trsf_emulator_${partnerId}_${amountPaise}` };
  }
  const client = new Razorpay({ key_id: keyId, key_secret: keySecret });
  const transfer = await client.transfers.create({ account: partnerId, amount: amountPaise, currency: 'INR' });
  return { transferId: transfer.id };
}
