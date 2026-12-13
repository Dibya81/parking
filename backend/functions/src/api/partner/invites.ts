import { getAuth } from 'firebase-admin/auth';
import { partnerSchemas } from '../../../../shared/schemas';
import { defineCallable } from '../../core/validation/callable';
import { getUserClaims, setUserClaims, type NilluClaims } from '../../core/auth/claims';
import { forbidden, notFound } from '../../core/errors';
import { addPartnerMember, getPartnerDoc, removePartnerMember } from '../../repositories/partners';

/** True if the caller's token shows them as a member of this partner. */
function callerBelongsToPartner(
  request: { auth?: { token: Record<string, unknown> } | null },
  partnerId: string,
): boolean {
  const token = request.auth?.token;
  if (!token || token.role !== 'partner') return false;
  const pids = (token.pids as string[] | undefined) ?? [];
  return pids.includes(partnerId);
}

export const inviteMember = defineCallable(
  partnerSchemas.inviteMemberSchema,
  async (data, request) => {
    if (!callerBelongsToPartner(request, data.partnerId)) {
      throw forbidden('Only a member of this partner can invite others');
    }
    const partnerSnap = await getPartnerDoc(data.partnerId);
    if (!partnerSnap.exists) throw notFound('Partner');

    const auth = getAuth();
    const isEmail = data.phoneOrEmail.includes('@');
    let user;
    try {
      user = isEmail
        ? await auth.getUserByEmail(data.phoneOrEmail)
        : await auth.getUserByPhoneNumber(data.phoneOrEmail);
    } catch {
      user = await auth.createUser(
        isEmail ? { email: data.phoneOrEmail } : { phoneNumber: data.phoneOrEmail },
      );
    }

    const existing: NilluClaims = (await getUserClaims(user.uid)) ?? { role: 'driver' };
    const pids = new Set(existing.pids ?? []);
    pids.add(data.partnerId);
    await setUserClaims(user.uid, { role: 'partner', pids: Array.from(pids) });
    await addPartnerMember(data.partnerId, user.uid, data.role, request.auth!.uid);

    return { uid: user.uid, role: data.role };
  },
);

export const removeMember = defineCallable(
  partnerSchemas.removeMemberSchema,
  async (data, request) => {
    if (!callerBelongsToPartner(request, data.partnerId)) {
      throw forbidden('Only a member of this partner can remove others');
    }
    await removePartnerMember(data.partnerId, data.uid);

    const existing = await getUserClaims(data.uid);
    if (existing?.pids) {
      const pids = existing.pids.filter((id) => id !== data.partnerId);
      await setUserClaims(data.uid, pids.length > 0 ? { ...existing, pids } : { role: 'driver' });
    }
    return { ok: true };
  },
);

export const inviteAttendant = defineCallable(
  partnerSchemas.inviteAttendantSchema,
  async (data, request) => {
    const token = request.auth!.token;
    if (token.role !== 'partner') throw forbidden('Only a partner can invite attendants');

    const auth = getAuth();
    let user;
    try {
      user = await auth.getUserByPhoneNumber(data.phone);
    } catch {
      user = await auth.createUser({ phoneNumber: data.phone });
    }

    const existing: NilluClaims = (await getUserClaims(user.uid)) ?? { role: 'driver' };
    const lots = new Set([...(existing.lots ?? []), ...data.lotIds]);
    await setUserClaims(user.uid, { role: 'attendant', lots: Array.from(lots) });

    return { uid: user.uid };
  },
);

/**
 * The removeAttendant schema only carries `uid` (Section 07's catalogue
 * does not scope it by partner or lot). Until Phase 3 adds a lots
 * repository to resolve "which of this partner's lots", this revokes the
 * attendant role entirely rather than guessing which lot ids to strip.
 */
export const removeAttendant = defineCallable(
  partnerSchemas.removeAttendantSchema,
  async (data, request) => {
    const token = request.auth!.token;
    if (token.role !== 'partner') throw forbidden('Only a partner can remove attendants');
    await setUserClaims(data.uid, { role: 'driver' });
    return { ok: true };
  },
);
