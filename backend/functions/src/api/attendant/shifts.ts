import { attendantSchemas } from '../../../../shared/schemas';
import { defineCallable } from '../../core/validation/callable';
import { forbidden, notFound } from '../../core/errors';
import { closeShiftDoc, getOpenShift, getShiftDoc, openShiftDoc } from '../../repositories/shifts';

function requireAssignedToLot(
  request: { auth?: { token: Record<string, unknown> } | null },
  lotId: string,
): void {
  const token = request.auth?.token;
  const lots = (token?.lots as string[] | undefined) ?? [];
  if (token?.role !== 'attendant' || !lots.includes(lotId)) {
    throw forbidden('You are not assigned to this lot');
  }
}

export const openShift = defineCallable(attendantSchemas.openShiftSchema, async (data, request) => {
  requireAssignedToLot(request, data.lotId);
  const uid = request.auth!.uid;
  const existing = await getOpenShift(uid, data.lotId);
  if (!existing.empty) {
    return { shiftId: existing.docs[0]!.id, status: 'open' as const };
  }
  const shiftId = await openShiftDoc({
    lotId: data.lotId,
    attendantUid: uid,
    openingFloat: data.openingFloat,
  });
  return { shiftId, status: 'open' as const };
});

export const closeShift = defineCallable(
  attendantSchemas.closeShiftSchema,
  async (data, request) => {
    const shiftSnap = await getShiftDoc(data.shiftId);
    if (!shiftSnap.exists) throw notFound('Shift');
    if (shiftSnap.data()?.attendantUid !== request.auth!.uid) {
      throw forbidden('This shift belongs to someone else');
    }
    await closeShiftDoc(data.shiftId, data.closingFloat);
    return { shiftId: data.shiftId, status: 'closed' as const };
  },
);
