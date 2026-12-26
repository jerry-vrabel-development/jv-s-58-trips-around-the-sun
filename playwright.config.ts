import { defineConfig, devices } from '@playwright/test';

const chromium = process.env.PW_CHROMIUM;
const launchOptions = chromium ? { executablePath: chromium } : {};

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: 'http://localhost:4173', trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run build && npm run preview',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], launchOptions } },
    { name: 'android', use: { ...devices['Pixel 7'], launchOptions } },
    { name: 'iphone', use: { ...devices['iPhone 14'] } },
  ],
});
