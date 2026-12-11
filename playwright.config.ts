import { defineConfig, devices } from '@playwright/test';

// End-to-end tests run against the production build (vite preview) in the system Chrome, phone-sized.
export default defineConfig({
  timeout: 90_000, // one long journey with accessibility audits on every screen
  testDir: 'e2e',
  fullyParallel: false,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure', // CI uploads it: open with `npx playwright show-trace`
    ...devices['Pixel 7'],
    channel: process.env.CI ? undefined : 'chrome',
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  webServer: { command: 'npm run build && npx vite preview --port 4173 --strictPort', port: 4173, reuseExistingServer: !process.env.CI, timeout: 120_000 },
});
