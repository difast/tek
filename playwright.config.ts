import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir:'tests',
  workers:1,
  use:{
    baseURL:'http://127.0.0.1:3101',
    browserName:'chromium',
    launchOptions:process.env.FORTRACE_CHROMIUM ? {executablePath:process.env.FORTRACE_CHROMIUM} : {},
  },
  webServer:{
    command:'mkdir -p test-results && node tests/start.mjs',
    url:'http://127.0.0.1:3101',
    timeout:30000,
    gracefulShutdown:{signal:'SIGTERM',timeout:4000},
  },
});
