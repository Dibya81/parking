import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * `firebase emulators:exec` only injects `.secret.local` into the Functions
 * emulator's own process; integration tests call a callable's handler
 * directly in-process (see test/integration/*.test.ts), which never goes
 * through that process, so `SecretParam.value()` would otherwise resolve
 * to nothing. Load the same file into this process's env, the same way a
 * developer's local `.secret.local` is meant to stand in for Secret Manager.
 */
const secretLocalPath = resolve(__dirname, '../.secret.local');
const contents = readFileSync(secretLocalPath, 'utf8');
for (const line of contents.split('\n')) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) continue;
  const eq = trimmed.indexOf('=');
  if (eq === -1) continue;
  const key = trimmed.slice(0, eq);
  if (process.env[key] === undefined) {
    process.env[key] = trimmed.slice(eq + 1);
  }
}
