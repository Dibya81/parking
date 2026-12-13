import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { REGION, smsApiKey } from '../../config';
import { inventoryDayKey } from '../../core/utils/time';
import {
  bookingCancelledNotification,
  bookingCheckedInNotification,
  bookingCompletedNotification,
  bookingConfirmedNotification,
  partnerNewBookingNotification,
  type NotificationContent,
} from '../../domain/notifications/templates';
import type { PriceBreakdown } from '../../../../shared/types';
import { getLotDoc } from '../../repositories/lots';
import { listPartnerMemberUids } from '../../repositories/partners';
import { createUserNotification, getUserDeviceTokens, getUserPhone } from '../../repositories/users';
import { sendPushToTokens } from '../../services/push/fcm';
import { sendSms } from '../../services/sms/msg91';

async function notifyUser(uid: string, content: NotificationContent, kind: string): Promise<void> {
  const tokens = await getUserDeviceTokens(uid);
  await Promise.all([createUserNotification(uid, { ...content, kind }), sendPushToTokens(tokens, content)]);
}

async function notifySmsReceipt(uid: string, templateId: string, variables: Record<string, string>): Promise<void> {
  const phone = await getUserPhone(uid);
  if (!phone) return;
  await sendSms(smsApiKey.value(), phone, templateId, variables);
}

/** Section 10: a cheap running total per IST day, for the admin ops dashboard -- not a ledger substitute. */
async function bumpDailyStats(fields: Record<string, number>): Promise<void> {
  const dayKey = inventoryDayKey(new Date());
  const increments: Record<string, FirebaseFirestore.FieldValue> = {};
  for (const [key, value] of Object.entries(fields)) {
    increments[key] = FieldValue.increment(value);
  }
  await getFirestore().collection('stats').doc(dayKey).set(increments, { merge: true });
}

/**
 * Section 10: fires once per booking status change (never on an
 * unrelated field update) to push/SMS the driver and alert the partner.
 * Best-effort -- a notification failure must never affect the booking
 * itself, so this trigger only ever reads/writes notification-adjacent
 * data, never the booking doc.
 */
export const onBookingWritten = onDocumentWritten(
  { document: 'bookings/{bookingId}', region: REGION, secrets: [smsApiKey] },
  async (event) => {
    const before = event.data?.before;
    const after = event.data?.after;
    if (!after?.exists) return;

    const data = after.data()!;
    const prevStatus = before?.exists ? (before.data()?.status as string | undefined) : undefined;
    const status = data.status as string;
    if (status === prevStatus) return;

    const lotSnap = await getLotDoc(data.lotId as string);
    const lotName = (lotSnap.data()?.name as string | undefined) ?? 'your lot';
    const driverUid = data.driverUid as string;

    if (status === 'CONFIRMED') {
      const breakdown = data.breakdown as PriceBreakdown;
      await notifyUser(driverUid, bookingConfirmedNotification(lotName, breakdown.totalPaise), 'booking_confirmed');
      await notifySmsReceipt(driverUid, 'booking_confirmed', { lotName, amount: String(breakdown.totalPaise) });
      await bumpDailyStats({ bookingsConfirmed: 1, grossRevenuePaise: breakdown.totalPaise });

      const partnerId = data.partnerId as string;
      const parkingChargePaise =
        breakdown.totalPaise - (breakdown.lines.find((l) => l.label === 'Convenience fee')?.amountPaise ?? 0);
      const memberUids = await listPartnerMemberUids(partnerId);
      const partnerContent = partnerNewBookingNotification(lotName, parkingChargePaise);
      await Promise.all(memberUids.map((uid) => notifyUser(uid, partnerContent, 'partner_new_booking')));
    } else if (status === 'CHECKED_IN') {
      await notifyUser(driverUid, bookingCheckedInNotification(lotName), 'booking_checked_in');
    } else if (status === 'COMPLETED') {
      const overstayDuesPaise = (data.overstayDuesPaise as number | undefined) ?? 0;
      await notifyUser(driverUid, bookingCompletedNotification(lotName, overstayDuesPaise), 'booking_completed');
    } else if (status === 'CANCELLED') {
      const refundPaise = (data.refundPaise as number | undefined) ?? 0;
      await notifyUser(driverUid, bookingCancelledNotification(lotName, refundPaise), 'booking_cancelled');
      await bumpDailyStats({ bookingsCancelled: 1 });
    }
  },
);
