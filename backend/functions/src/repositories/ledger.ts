import { FieldValue, getFirestore, type Transaction } from 'firebase-admin/firestore';
import { isBalanced, type LedgerEntry } from '../domain/ledger/entries';

const ledgerCol = () => getFirestore().collection('ledger');

/**
 * Non-negotiable rule: the ledger is double-entry and entries are
 * immutable -- there is deliberately no update/delete here. The balance
 * check is a defensive re-check; the domain builders already guarantee it,
 * but a ledger is the wrong place to ever trust that blindly.
 */
export function writeLedgerEntry(tx: Transaction, entry: LedgerEntry): void {
  if (!isBalanced(entry.lines)) {
    throw new Error(`Ledger entry for booking ${entry.bookingId} does not balance`);
  }
  tx.set(ledgerCol().doc(), { ...entry, createdAt: FieldValue.serverTimestamp() });
}
