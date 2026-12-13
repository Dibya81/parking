import { paiseToRupeeString } from '../../core/utils/money';

export interface NotificationContent {
  title: string;
  body: string;
}

export function bookingConfirmedNotification(lotName: string, totalPaise: number): NotificationContent {
  return {
    title: 'Booking confirmed',
    body: `Your spot at ${lotName} is booked. Paid ₹${paiseToRupeeString(totalPaise)}.`,
  };
}

export function bookingCheckedInNotification(lotName: string): NotificationContent {
  return { title: "You're parked", body: `Checked in at ${lotName}. Have a good one!` };
}

export function bookingCompletedNotification(lotName: string, overstayDuesPaise: number): NotificationContent {
  if (overstayDuesPaise > 0) {
    return {
      title: 'Checked out',
      body: `Thanks for parking at ${lotName}. Overstay dues of ₹${paiseToRupeeString(overstayDuesPaise)} apply.`,
    };
  }
  return { title: 'Checked out', body: `Thanks for parking at ${lotName}. See you again!` };
}

export function bookingCancelledNotification(lotName: string, refundPaise: number): NotificationContent {
  const refundLine = refundPaise > 0 ? ` A refund of ₹${paiseToRupeeString(refundPaise)} is on its way.` : '';
  return { title: 'Booking cancelled', body: `Your booking at ${lotName} was cancelled.${refundLine}` };
}

export function partnerNewBookingNotification(lotName: string, parkingChargePaise: number): NotificationContent {
  return {
    title: 'New booking',
    body: `A new booking just came in at ${lotName} for ₹${paiseToRupeeString(parkingChargePaise)}.`,
  };
}
