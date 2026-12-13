/**
 * Loads Bengaluru zones, demo partners and demo lots into the Firestore
 * emulator. Run with the emulator already started (`firebase emulators:start`
 * or inside `firebase emulators:exec`), via `npm --prefix functions run seed`.
 * Writes straight through the Admin SDK: this bypasses the Cloud Functions
 * write path on purpose, because it is only ever run against the emulator.
 */
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import zones from '../data/zones.json';
import partners from '../data/partners.json';
import lots from '../data/lots.json';
import pricing from '../data/pricing.json';

function assertEmulator(): void {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error(
      'FIRESTORE_EMULATOR_HOST is not set. Refusing to run the seed script ' +
        'outside the emulator: start it first with `firebase emulators:start`.',
    );
  }
}

async function main(): Promise<void> {
  assertEmulator();
  const projectId = process.env.GCLOUD_PROJECT ?? 'demo-nillu';
  initializeApp({ projectId });
  const db = getFirestore();

  const batch = db.batch();
  for (const zone of zones) {
    const { id, ...rest } = zone as { id: string } & Record<string, unknown>;
    batch.set(db.collection('zones').doc(id), rest);
  }
  for (const partner of partners) {
    const { id, ...rest } = partner as { id: string } & Record<string, unknown>;
    batch.set(db.collection('partners').doc(id), rest);
  }
  for (const lot of lots) {
    const { id, ...rest } = lot as { id: string } & Record<string, unknown>;
    batch.set(db.collection('lots').doc(id), rest);
  }
  let ruleCount = 0;
  for (const entry of pricing as { lotId: string; rules: Record<string, unknown>[] }[]) {
    for (const rule of entry.rules) {
      batch.set(db.collection('lots').doc(entry.lotId).collection('pricing').doc(), rule);
      ruleCount++;
    }
  }
  await batch.commit();

  // eslint-disable-next-line no-console
  console.log(
    `Seeded ${zones.length} zones, ${partners.length} partners, ${lots.length} lots and ${ruleCount} pricing rules into ${projectId}.`,
  );
}

main().catch((err: unknown) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
