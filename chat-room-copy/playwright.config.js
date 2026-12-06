import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export default defineConfig({ testDir: './tests', use: { baseURL: 'http://localhost:5199', launchOptions: existsSync(chrome) ? { executablePath: chrome } : {} }, webServer: { command: 'npm run client -- --port 5199 --strictPort', url: 'http://localhost:5199', reuseExistingServer: false } });
