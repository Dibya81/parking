import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const auditLogCol = () => getFirestore().collection('auditLog');

/**
 * Section 10: every admin action that changes state is recorded here --
 * who, what, on which target, with what details -- separately from the
 * domain collections themselves, which only ever hold current state.
 */
export async function writeAuditLogEntry(input: {
  actorUid: string;
  action: string;
  targetType: string;
  targetId: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  await auditLogCol().add({ ...input, createdAt: FieldValue.serverTimestamp() });
}
