import * as fs from 'node:fs';
import * as path from 'node:path';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';

function hostPort(raw: string | undefined, label: string): { host: string; port: number } {
  if (!raw) {
    throw new Error(`${label} is not set. Run these tests inside \`firebase emulators:exec\`.`);
  }
  const [host, portStr] = raw.split(':');
  return { host, port: Number(portStr) };
}

/**
 * Storage rules reference `firestore.get()` (lots/{lotId}/photos is public
 * only once the lot is live), so this environment configures both emulators
 * for the same project -- matching how they run together in production.
 */
export async function makeStorageTestEnv(projectId: string): Promise<RulesTestEnvironment> {
  const storage = hostPort(process.env.FIREBASE_STORAGE_EMULATOR_HOST, 'FIREBASE_STORAGE_EMULATOR_HOST');
  const firestore = hostPort(process.env.FIRESTORE_EMULATOR_HOST, 'FIRESTORE_EMULATOR_HOST');
  const storageRules = fs.readFileSync(
    path.resolve(__dirname, '../../firebase/storage/rules/storage.rules'),
    'utf8',
  );
  const firestoreRules = fs.readFileSync(
    path.resolve(__dirname, '../../firebase/firestore/rules/firestore.rules'),
    'utf8',
  );
  return initializeTestEnvironment({
    projectId,
    storage: { rules: storageRules, host: storage.host, port: storage.port },
    firestore: { rules: firestoreRules, host: firestore.host, port: firestore.port },
  });
}
