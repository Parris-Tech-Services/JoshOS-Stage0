// Capture Stage 0 shell evidence at 1024x768 and HiDPI.
//
// Run: node scripts/capture-shell-screenshots.cjs
// Requires Playwright with Chromium. Set CHROMIUM_EXECUTABLE to use a local browser.
// Output: docs/evidence/2026-12-20-stage0-design/ (override with SCREENSHOT_DIR).

const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('../tests/shell-server.cjs');

const root = path.resolve(__dirname, '..');
const outDir = path.resolve(root, process.env.SCREENSHOT_DIR || 'docs/evidence/2026-12-20-stage0-design');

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
    localStorage.setItem('joshos.contrast', JSON.stringify(s.contrast || 'normal'));
    localStorage.setItem('joshos.wallpaper', JSON.stringify('dusk'));
    if (s.tourSeen) localStorage.setItem('joshos.tourSeen', 'true');
    if (s.reducedMotion) localStorage.setItem('joshos.reducedMotion', 'true');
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
  await page.screenshot({ path: path.join(outDir, filename) });
  console.log(filename);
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
    // First-run Home, dark and light, including the optional tour invitation.
    let session = await openShell(browser, server, { theme: 'dark', tourSeen: false });
    await capture(session.page, 'home-1024x768-dark.png');
    await session.context.close();

    session = await openShell(browser, server, { theme: 'light', tourSeen: false });
    await capture(session.page, 'home-1024x768-light.png');
    await session.context.close();

    // HiDPI: 1024x768 CSS pixels rendered at deviceScaleFactor 2 (2048x1536 PNG).
    session = await openShell(browser, server, { theme: 'dark', tourSeen: false, scale: 2 });
    await capture(session.page, 'home-hidpi-2x-dark.png');
    await session.context.close();

    // High contrast and reduced motion are token-driven accessibility modes.
    session = await openShell(browser, server, { theme: 'light', contrast: 'high', reducedMotion: true, tourSeen: true });
    await capture(session.page, 'home-high-contrast-light.png');
    await session.context.close();

    // Optional tour.
    session = await openShell(browser, server, { theme: 'dark', tourSeen: true });
    await session.page.getByRole('button', { name: /Take the optional tour/i }).click();
    await session.page.waitForSelector('.tour-card');
    await capture(session.page, 'tour-1024x768-dark.png');
    await session.context.close();

    // Global search / launcher.
    session = await openShell(browser, server, { theme: 'dark', tourSeen: true });
    await session.page.keyboard.press(process.platform === 'darwin' ? 'Meta+K' : 'Control+K');
    await session.page.waitForSelector('.command-palette');
    await session.page.locator('#launcher-input').fill('recovery');
    await session.page.waitForSelector('.palette-item');
    await capture(session.page, 'search-1024x768-dark.png');
    await session.context.close();

    // Recovery prototype: overview, safe graphics, report review, known-good, manual.
    session = await openShell(browser, server, { theme: 'dark', tourSeen: true });
    await session.page.evaluate(() => {
      JoshOS.windows().forEach((win) => JoshOS.closeWindow(win));
      JoshOS.openApp('recovery');
    });
    await session.page.waitForSelector('.window[aria-label="Recovery"]');
    await capture(session.page, 'recovery-overview-1024x768-dark.png');

    await session.page.getByRole('button', { name: 'Safe graphics' }).click();
    await capture(session.page, 'recovery-safe-graphics-1024x768-dark.png');

    await session.page.getByRole('button', { name: 'Diagnostic report' }).click();
    await session.page.locator('.recovery-main').evaluate((el) => { el.scrollTop = 0; });
    await capture(session.page, 'recovery-report-1024x768-dark.png');
    await session.page.getByRole('button', { name: 'Preview reviewed report' }).click();
    await session.page.locator('.recovery-main').evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await capture(session.page, 'recovery-report-preview-1024x768-dark.png');

    await session.page.getByRole('button', { name: 'Previous known-good' }).click();
    await session.page.getByRole('button', { name: 'Preview restore steps' }).click();
    await session.page.locator('.restore-plan').scrollIntoViewIfNeeded();
    await capture(session.page, 'recovery-known-good-1024x768-dark.png');

    await session.page.getByRole('button', { name: 'Manual recovery' }).click();
    await session.page.locator('.recovery-main').evaluate((el) => { el.scrollTop = 0; });
    await capture(session.page, 'recovery-manual-1024x768-dark.png');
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
