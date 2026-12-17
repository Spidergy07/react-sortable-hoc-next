import {existsSync, readdirSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {defineConfig, chromium} from '@playwright/test';

const port = Number(process.env.E2E_PORT || 4179);

// Headless only. Uses Playwright's Chromium when installed
// (`npx playwright install chromium --only-shell`); otherwise falls back to
// PW_CHROMIUM_EXECUTABLE or an agent-browser Chrome for Testing build.
function executablePath() {
  if (process.env.PW_CHROMIUM_EXECUTABLE) {
    return process.env.PW_CHROMIUM_EXECUTABLE;
  }
  try {
    if (existsSync(chromium.executablePath())) {
      return undefined;
    }
  } catch {
    // fall through
  }
  const dir = join(homedir(), '.agent-browser/browsers');
  if (existsSync(dir)) {
    for (const entry of readdirSync(dir).sort().reverse()) {
      const candidate = join(
        dir,
        entry,
        'Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
      );
      if (existsSync(candidate)) {
        return candidate;
      }
    }
  }
  return undefined;
}

const launchOptions = {executablePath: executablePath()};

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    headless: true,
    hasTouch: true,
    viewport: {width: 1000, height: 1400},
    launchOptions,
  },
  webServer: {
    command: 'node e2e/serve.mjs',
    url: `http://127.0.0.1:${port}/react19/`,
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: 'pipe',
  },
  // react19/react18 run in the CI matrix; react17/react16 are smoke checks
  // for the low end of the peer range (install with npm run deps:legacy).
  projects: ['react19', 'react18', 'react17', 'react16'].map((name) => ({
    name,
    use: {browserName: 'chromium', baseURL: `http://127.0.0.1:${port}/${name}/`},
  })),
});
