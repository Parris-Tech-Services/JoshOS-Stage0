// Browser smoke tests for the Stage 0 shell prototypes:
// D01 signature tokens, D02 Home/search/tour, D09 Recovery UX.
//
// Run: node tests/shell-prototype.cjs
// Requires Playwright with Chromium (same dependency as pages.yml).

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./shell-server.cjs');

const root = path.resolve(__dirname, '..');
const SOURCE_FILES = ['shell/shell.js', 'shell/apps.js', 'shell/icons.js', 'shell/shell.css', 'shell/index.html'];
const SHORTCUT = process.platform === 'darwin' ? 'Meta+K' : 'Control+K';

async function main() {
  // Guard the token single-source rule: no colour literals in shell code.
  for (const relative of SOURCE_FILES) {
    const text = fs.readFileSync(path.join(root, relative), 'utf8');
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(text), `${relative} contains a colour literal; add a token instead`);
  }

  const server = await startServer(root);
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    args: ['--no-sandbox']
  });

  try {
    const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.route('**/tracker.js', (route) => route.abort());
    await page.goto(server.url, { waitUntil: 'domcontentloaded' });

    await page.waitForSelector('.home-app');
    assert.equal(await page.locator('#dock .dock-item').count(), 6, 'dock exposes all six prototype apps');
    assert.ok((await page.locator('#launcher-button').innerText()).toLowerCase().includes('search'));
    assert.ok((await page.locator('#launcher-button').innerText()).includes('K'), 'keyboard hint visible');
    assert.match(await page.locator('.home-app').innerText(), /Prototype/);
    assert.match(await page.locator('.home-app').innerText(), /Image-backed \+ prototype/);
    assert.match(await page.locator('.home-app').innerText(), /Recovery prototype/);
    assert.match(await page.locator('.home-welcome').innerText(), /optional/i);

    // Home/tour is optional: "Not now" dismisses it and records the choice locally.
    await page.getByRole('button', { name: 'Not now' }).click();
    assert.equal(await page.locator('.home-welcome').count(), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem('joshos.tourSeen')), 'true');

    // Searchable actions/apps, keyboard launch.
    await page.keyboard.press(SHORTCUT);
    await page.waitForSelector('.command-palette');
    assert.match(await page.locator('.command-palette').innerText(), /Scope: apps and actions/);
    await page.locator('#launcher-input').fill('recovery');
    await page.waitForSelector('.palette-item');
    assert.match(await page.locator('.palette-item').innerText(), /Interface preview; no backend or privileges/);
    await page.keyboard.press('Enter');

    const recovery = page.locator('.window[aria-label="Recovery"]');
    await recovery.waitFor();
    assert.match(await recovery.innerText(), /Prototype only/);
    assert.match(await recovery.innerText(), /no recovery backend is connected/);

    // Safe graphics: explicit plan, clearly not applied.
    await recovery.getByRole('button', { name: 'Safe graphics' }).click();
    assert.match(await recovery.innerText(), /Plan preview only/);
    assert.match(await recovery.innerText(), /does not read a GPU or change a boot entry/);

    // Diagnostic report: sample labels and review preview.
    await recovery.getByRole('button', { name: 'Diagnostic report' }).click();
    assert.match(await recovery.innerText(), /Sample report/);
    assert.match(await recovery.innerText(), /not read from this device/);
    await recovery.getByRole('button', { name: 'Preview reviewed report' }).click();
    const preview = await recovery.locator('.report-preview').innerText();
    assert.match(preview, /SAMPLE REPORT/);
    assert.match(preview, /Build: sample: josh-os-stage0/);
    assert.ok(!/password|token|serial number:/i.test(preview), 'sample export contains no credential-shaped fields');

    // Previous known-good: sample snapshots and an explicit non-applied plan.
    await recovery.getByRole('button', { name: 'Previous known-good' }).click();
    assert.match(await recovery.innerText(), /Sample snapshots/);
    assert.match(await recovery.innerText(), /No snapshot exists on this machine/);
    await recovery.getByRole('button', { name: 'Preview restore steps' }).click();
    const plan = await recovery.locator('.restore-plan').innerText();
    assert.match(plan, /Sample restore plan/);
    assert.match(plan, /authenticate/);
    assert.match(plan, /Not applied/);
    assert.match(plan, /never close unsaved work silently/);

    // Manual recovery: keyboard notes, no credential collection or root shell.
    await recovery.getByRole('button', { name: 'Manual recovery' }).click();
    assert.match(await recovery.innerText(), /Ctrl\+Alt\+F3/);
    assert.match(await recovery.innerText(), /no universal root password/);
    assert.match(await recovery.innerText(), /No credentials are collected here/);

    // Tour: optional, keyboard-dismissible, and records completion.
    await page.evaluate(() => JoshOS.startTour());
    await page.waitForSelector('.tour-card');
    assert.match(await page.locator('.tour-card').innerText(), /1 of 5/i);
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Next');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.tour-card').count(), 0);

    // Appearance and accessibility actions apply immediately.
    await page.keyboard.press(SHORTCUT);
    await page.locator('#launcher-input').fill('high contrast');
    await page.getByRole('option', { name: /Turn on high contrast/ }).waitFor();
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.documentElement.dataset.contrast), 'high');

    await page.keyboard.press(SHORTCUT);
    await page.locator('#launcher-input').fill('light theme');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light');

    await page.evaluate(() => JoshOS.openApp('settings'));
    const settings = page.locator('.window[aria-label="Settings"]');
    await settings.waitFor();
    await settings.getByRole('button', { name: 'Dark', exact: true }).click();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
    await settings.getByRole('button', { name: 'Jade', exact: true }).click();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.accent), 'jade');
    await settings.getByRole('button', { name: 'Reduce motion', exact: true }).click();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.motion), 'reduced');
    await settings.getByRole('button', { name: 'Canopy', exact: true }).click();
    assert.equal(await page.evaluate(() => JoshOS.wallpaper()), 'canopy');

    // Closing every window leaves an explanatory desktop surface, not a blank canvas.
    await page.evaluate(() => JoshOS.windows().forEach((win) => JoshOS.closeWindow(win)));
    assert.equal(await page.locator('.window').count(), 0);
    await page.waitForSelector('#desktop-hint:not([hidden])');
    assert.match(await page.locator('#desktop-hint').innerText(), /Nothing open yet/);
    await page.locator('#hint-home').click();
    await page.waitForSelector('.home-app');

    assert.deepEqual(pageErrors, [], 'no uncaught page errors');
    console.log('PASS shell prototype: tokens, Home/tour, search, Recovery, accessibility modes');
  } finally {
    await browser.close();
    await server.close();
  }
}

main().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
