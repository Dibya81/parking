import { partnerSchemas } from '../../../../shared/schemas';
import { defineCallable } from '../../core/validation/callable';
import { forbidden } from '../../core/errors';
import { setUserClaims, type NilluClaims } from '../../core/auth/claims';
import { policyDefaults } from '../../config';
import { addPartnerMember, createPartnerDoc, setPartnerKyc } from '../../repositories/partners';
import { createKycUploadUrl } from '../../services/storage/signedUrl';

/**
 * Creates a new partner org and makes the caller its owner. The caller's
 * own Firebase Auth account already exists (they signed up as a driver
 * per Section 05); this upgrades their claim to `partner`.
 */
export const startOnboarding = defineCallable(
  partnerSchemas.startOnboardingSchema,
  async (data, request) => {
    const uid = request.auth!.uid;
    const partnerId = await createPartnerDoc({
      legalName: data.legalName,
      sector: data.sector,
      contact: data.contact,
      commissionBps: policyDefaults.commissionBps,
    });
    await addPartnerMember(partnerId, uid, 'owner', uid);

    const existing: NilluClaims = (request.auth!.token as unknown as NilluClaims) ?? {
      role: 'driver',
    };
    const pids = new Set([...(existing.pids ?? []), partnerId]);
    await setUserClaims(uid, { role: 'partner', pids: Array.from(pids) });

    return { partnerId };
  },
);

export const getKycUploadUrl = defineCallable(
  partnerSchemas.getKycUploadUrlSchema,
  async (data, request) => {
    const token = request.auth!.token;
    if (
      token.role !== 'partner' ||
      !((token.pids as string[] | undefined) ?? []).includes(data.partnerId)
    ) {
      throw forbidden('Only a member of this partner can upload its KYC documents');
    }
    return createKycUploadUrl(data.partnerId, data.fileName, data.contentType);
  },
);

export const submitKyc = defineCallable(partnerSchemas.submitKycSchema, async (data, request) => {
  const token = request.auth!.token;
  if (
    token.role !== 'partner' ||
    !((token.pids as string[] | undefined) ?? []).includes(data.partnerId)
  ) {
    throw forbidden('Only a member of this partner can submit its KYC');
  }
  // KYC itself is reviewed by an admin (reviewPartner); submitting here just
  // moves it from "pending" to "pending" with the documents attached, ready
  // for review -- it never sets "verified" itself.
  await setPartnerKyc(data.partnerId, {
    pan: data.pan,
    gstin: data.gstin,
    payout: data.payout,
    filePaths: data.filePaths,
    kycStatus: 'pending',
  });
  return { kycStatus: 'pending' as const };
});
