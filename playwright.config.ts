import { defineConfig } from '@playwright/test';

const size = (width: number, height: number) => ({ use: { viewport: { width, height } } });

export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  workers: 2,
  use: {
    baseURL: process.env.SITE_URL ?? 'http://localhost:4173/',
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  projects: [
    { name: 'laptop', ...size(1366, 768) },
    { name: 'projector', ...size(1920, 1080) },
  ],
  ...(process.env.SITE_URL ? {} : { webServer: { command: 'npm run preview -- --port 4173', port: 4173 } }),
});
