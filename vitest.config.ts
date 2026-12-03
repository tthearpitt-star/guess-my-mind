import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    environment: 'node',
    testTimeout: 20_000,
    // Integration tests run the real server in memory-only mode.
    env: { DATABASE_URL: '', LOG_LEVEL: 'error', NODE_ENV: 'test' },
  },
});
