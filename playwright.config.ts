import { defineConfig } from '@playwright/test';

// E2E_LIVE=1 runs against the real public API instead of the local stand-in.
const live = !!process.env.E2E_LIVE;
export default defineConfig({
  testDir: './e2e',
  timeout: 60000,
  use: {
    baseURL: 'http://localhost:4173',
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
  },
  webServer: [
    { command: 'npm run preview -- --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: false },
    ...(live ? [] : [{ command: 'node e2e/mock-server.cjs', url: 'http://localhost:3999/posts/1', reuseExistingServer: false }]),
  ],
});
