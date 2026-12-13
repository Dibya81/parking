import { isEmulator } from '../../config';

/**
 * MSG91 (DLT-registered templates) needs a live account and approved
 * template ids this environment doesn't have, same situation as Razorpay:
 * the emulator logs what would have been sent instead of calling out.
 */
export async function sendSms(apiKey: string, toPhone: string, templateId: string, variables: Record<string, string>): Promise<void> {
  if (isEmulator) {
    console.log('[emulator] sms stub', { toPhone, templateId, variables });
    return;
  }
  const response = await fetch('https://control.msg91.com/api/v5/flow/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', authkey: apiKey },
    body: JSON.stringify({ template_id: templateId, mobiles: toPhone, ...variables }),
  });
  if (!response.ok) {
    throw new Error(`MSG91 request failed: ${response.status} ${await response.text()}`);
  }
}
