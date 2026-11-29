import { defineConfig, devices } from '@playwright/test';
import { Config } from './src/common/env';

const testUrl = Config.ssrUrl;

const isE2eDebug = () => {
  const value = process.env.IS_E2E_TEST_DEBUG_MODE;

  if (value === undefined || value === '') {
    return false;
  }

  if (value === 'true') {
    return true;
  }

  if (value === 'false') {
    return false;
  }

  throw new Error('IS_E2E_TEST_DEBUG_MODE must be "true" or "false"');
};

export default defineConfig({
  testDir: './src',
  testMatch: /.*\.e2e\.test\.(ts|tsx)/,
  // Tests in a file share one page, and the mock API store is process-wide.
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: 'list',
  preserveOutput: 'failures-only',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: testUrl,
    testIdAttribute: 'data-test-id',
    headless: !isE2eDebug(),
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'npm run serve:test',
    url: testUrl,
    reuseExistingServer: !process.env.CI,
    stdout: 'pipe',
  },
});
