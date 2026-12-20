// Capture Stage 0 evidence for S0-D03 Explain mode and S0-D05 Spaces.
//
// Run: node scripts/capture-explain-spaces-screenshots.cjs
// Requires Playwright with Chromium. Set CHROMIUM_EXECUTABLE to use a local browser.
// Output: docs/evidence/2026-12-20-stage0-explain-spaces/ (override with SCREENSHOT_DIR).

const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('../tests/shell-server.cjs');

const root = path.resolve(__dirname, '..');
const outDir = path.resolve(root, process.env.SCREENSHOT_DIR || 'docs/evidence/2026-12-20-stage0-explain-spaces');

async function openShell(browser, server, settings) {
  const context = await browser.newContext({
    viewport: { width: 1024, height: 768 },
    deviceScaleFactor: settings.scale || 1,
    colorScheme: settings.theme === 'light' ? 'light' : 'dark'
  });
  const page = await context.newPage();
  await page.route('**/tracker.js', (route) => route.abort());
  await page.addInitScript((s) => {
    localStorage.setItem('joshos.theme', JSON.stringify(s.theme));
    localStorage.setItem('joshos.wallpaper', JSON.stringify('dusk'));
    if (s.tourSeen) localStorage.setItem('joshos.tourSeen', 'true');
  }, settings);
  await page.goto(server.url, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.home-app');
  await page.waitForTimeout(850);
  await page.evaluate(() => {
    document.querySelectorAll('.notification').forEach((node) => node.remove());
  });
  return { context, page };
}

async function capture(page, filename) {
  await page.evaluate(() => {
    document.querySelectorAll('.notification').forEach((node) => node.remove());
  });
  await page.screenshot({ path: path.join(outDir, filename) });
  console.log(filename);
}

async function openExplain(page, contextId, questionId) {
  await page.evaluate((id) => {
    JoshOS.windows().forEach((win) => JoshOS.closeWindow(win));
    JoshOS.requestExplain(id);
  }, contextId);
  await page.waitForSelector('.window[aria-label="Explain"]');
  if (questionId) {
    await page.locator('#explain-question').selectOption(questionId);
  }
  await page.waitForTimeout(120);
}

async function populateSpaces(page) {
  await page.evaluate(() => {
    JoshOS.windows().forEach((win) => JoshOS.closeWindow(win));
    JoshOS.openApp('terminal');
    JoshOS.openApp('editor');
    JoshOS.saveSpace('Sample \u00b7 Focus');
    JoshOS.windows().forEach((win) => JoshOS.closeWindow(win));
    JoshOS.openApp('explain');
    JoshOS.openApp('recovery');
    JoshOS.saveSpace('Sample \u00b7 Review');
    JoshOS.openApp('spaces');
  });
  await page.waitForSelector('.window[aria-label="Spaces"]');
  await page.waitForSelector('.space-card');
  await page.waitForTimeout(150);
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const server = await startServer(root);
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    args: ['--no-sandbox']
  });

  try {
    let session = await openShell(browser, server, { theme: 'dark', tourSeen: true });
    await openExplain(session.page, 'display');
    await capture(session.page, 'explain-display-1024x768-dark.png');
    await session.context.close();

    session = await openShell(browser, server, { theme: 'dark', tourSeen: true });
    await openExplain(session.page, 'audio');
    await capture(session.page, 'explain-audio-1024x768-dark.png');
    await session.context.close();

    session = await openShell(browser, server, { theme: 'dark', tourSeen: true });
    await openExplain(session.page, 'network', 'network-controls-disabled');
    await capture(session.page, 'explain-network-1024x768-dark.png');
    await session.context.close();

    session = await openShell(browser, server, { theme: 'light', tourSeen: true });
    await openExplain(session.page, 'display');
    await capture(session.page, 'explain-display-1024x768-light.png');
    await session.context.close();

    // HiDPI: 1024x768 CSS pixels rendered at deviceScaleFactor 2 (2048x1536 PNG).
    session = await openShell(browser, server, { theme: 'dark', tourSeen: true, scale: 2 });
    await openExplain(session.page, 'display');
    await capture(session.page, 'explain-display-hidpi-2x-dark.png');
    await session.context.close();

    session = await openShell(browser, server, { theme: 'dark', tourSeen: true });
    await populateSpaces(session.page);
    await capture(session.page, 'spaces-list-1024x768-dark.png');
    const focusCard = session.page.locator('.space-card').filter({ hasText: 'Sample \u00b7 Focus' });
    await focusCard.getByRole('button', { name: 'Restore' }).click();
    await session.page.waitForSelector('.space-review:not([hidden])');
    await capture(session.page, 'spaces-restore-review-1024x768-dark.png');
    await session.context.close();

    session = await openShell(browser, server, { theme: 'dark', tourSeen: true, scale: 2 });
    await populateSpaces(session.page);
    await capture(session.page, 'spaces-list-hidpi-2x-dark.png');
    await session.context.close();
  } finally {
    await browser.close();
    await server.close();
  }
}

main().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
