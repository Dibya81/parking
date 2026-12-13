import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['firestore/**/*.test.ts', 'storage/**/*.test.ts'],
    testTimeout: 20_000,
    hookTimeout: 20_000,
    // Rules tests share one emulator project; running files in parallel
    // workers would race on the same Firestore data.
    fileParallelism: false,
  },
});
