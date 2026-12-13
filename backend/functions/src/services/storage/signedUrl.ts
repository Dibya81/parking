import { getStorage } from 'firebase-admin/storage';

const SIGNED_URL_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_KYC_FILE_BYTES = 10 * 1024 * 1024; // Section 11: PDF/JPG <= 10MB

/**
 * Issues a short-lived signed upload URL for a KYC document (Section 11:
 * `kyc/{partnerId}/...` is writable only via a signed URL the partner
 * owner receives, never by a direct Storage-rules-checked client write).
 */
export async function createKycUploadUrl(
  partnerId: string,
  fileName: string,
  contentType: 'application/pdf' | 'image/jpeg',
): Promise<{ path: string; uploadUrl: string }> {
  const path = `kyc/${partnerId}/${Date.now()}-${fileName}`;
  const file = getStorage().bucket().file(path);
  const [uploadUrl] = await file.getSignedUrl({
    version: 'v4',
    action: 'write',
    expires: Date.now() + SIGNED_URL_TTL_MS,
    contentType,
    extensionHeaders: { 'x-goog-content-length-range': `0,${MAX_KYC_FILE_BYTES}` },
  });
  return { path, uploadUrl };
}
