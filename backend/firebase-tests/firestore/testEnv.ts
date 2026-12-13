import * as fs from 'node:fs';
import * as path from 'node:path';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';

/** Parses `FIRESTORE_EMULATOR_HOST` (e.g. "127.0.0.1:8080") set by `firebase emulators:exec`. */
function emulatorHostPort(): { host: string; port: number } {
  const raw = process.env.FIRESTORE_EMULATOR_HOST;
  if (!raw) {
    throw new Error(
      'FIRESTORE_EMULATOR_HOST is not set. Run these tests inside `firebase emulators:exec`.',
    );
  }
  const [host, portStr] = raw.split(':');
  return { host, port: Number(portStr) };
}

export async function makeTestEnv(projectId: string): Promise<RulesTestEnvironment> {
  const { host, port } = emulatorHostPort();
  const rules = fs.readFileSync(
    path.resolve(__dirname, '../../firebase/firestore/rules/firestore.rules'),
    'utf8',
  );
  return initializeTestEnvironment({
    projectId,
    firestore: { rules, host, port },
  });
}
