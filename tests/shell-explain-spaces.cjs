// Browser smoke tests for the S0-D03 Explain mode and S0-D05 Spaces prototypes.
//
// Run: node tests/shell-explain-spaces.cjs

const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { startServer } = require('./shell-server.cjs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const SHORTCUT = process.platform === 'darwin' ? 'Meta+K' : 'Control+K';

async function newPage(browser, server) {
  const context = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.route('**/tracker.js', (route) => route.abort());
  await page.goto(server.url, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.home-app');
  return { context, page, pageErrors };
}

async function runExplain(browser, server) {
  const { context, page, pageErrors } = await newPage(browser, server);

  // Searchable command launches the display example directly.
  await page.keyboard.press(SHORTCUT);
  await page.locator('#launcher-input').fill('Explain the sample display state');
  await page.getByRole('option', { name: /Explain the sample display state/ }).waitFor();
  await page.keyboard.press('Enter');
  const explain = page.locator('.window[aria-label="Explain"]');
  await explain.waitFor();

  assert.match(await explain.innerText(), /Sample evidence only/);
  assert.match(await explain.innerText(), /Explain display/);
  assert.match(await explain.innerText(), /sample: internal panel, 1024x768/);

  // The question selector changes the explanation and evidence.
  const question = explain.locator('#explain-question');
  assert.equal(await question.inputValue(), 'display-mode');
  await question.selectOption('display-corruption');
  assert.match(await explain.innerText(), /does not establish root cause/);
  assert.match(await explain.innerText(), /sample: software Pixman/);
  assert.match(await explain.innerText(), /Limit:/);

  await explain.getByRole('button', { name: 'Audio', exact: true }).click();
  assert.match(await explain.innerText(), /Explain audio/);
  assert.match(await explain.innerText(), /sample: muted/);
  await explain.getByRole('button', { name: 'Network', exact: true }).click();
  assert.match(await explain.innerText(), /Explain network/);
  await explain.locator('#explain-question').selectOption('network-controls-disabled');
  assert.match(await explain.innerText(), /image-backed/);

  // Settings has an Explain context action for the network example.
  await explain.getByRole('button', { name: 'Display', exact: true }).click();
  await page.evaluate(() => JoshOS.openApp('settings'));
  const settings = page.locator('.window[aria-label="Settings"]');
  await settings.waitFor();
  await settings.getByRole('button', { name: 'Explain the sample network state' }).click();
  await page.waitForFunction(() => {
    const heading = document.querySelector('.window[aria-label="Explain"] .explain-header h2');
    return heading && heading.textContent === 'Explain network';
  });

  assert.deepEqual(pageErrors, [], 'Explain mode produced no uncaught errors');
  await context.close();
}

async function runSpaces(browser, server) {
  const { context, page, pageErrors } = await newPage(browser, server);

  await page.evaluate(() => JoshOS.openApp('terminal'));
  await page.waitForSelector('.window[aria-label="Terminal"]');
  await page.waitForFunction(() => document.activeElement && document.activeElement.classList.contains('terminal-input'));
  await page.locator('.dock-item[data-app="spaces"]').click();
  const spaces = page.locator('.window[aria-label="Spaces"]');
  await spaces.waitFor();

  // Create a saved layout from the current desktop.
  await page.locator('#space-name-input').fill('Sample Focus');
  assert.equal(await page.locator('#space-name-input').inputValue(), 'Sample Focus');
  await page.getByRole('button', { name: 'Save current desktop' }).click();
  assert.equal(await page.locator('.space-card').count(), 1);
  assert.match(await page.locator('.space-card').innerText(), /Sample Focus/);
  const chips = await page.locator('.space-card .space-apps').innerText();
  assert.match(chips, /Home/);
  assert.match(chips, /Terminal/);
  assert.ok(!/Spaces/.test(chips), 'Spaces management window is not part of the saved layout');

  const saved = await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('joshos.spaces'));
    return store.spaces[0];
  });
  assert.equal(saved.windows.length, 2);
  assert.ok(saved.windows.every((win) => Number.isFinite(win.x) && Number.isFinite(win.y)));
  const terminalSnapshot = saved.windows.find((win) => win.appId === 'terminal');

  // Rename through the inline form.
  await page.getByRole('button', { name: 'Rename' }).click();
  await page.getByRole('textbox', { name: 'New space name' }).fill('Sample Deep work');
  await page.getByRole('button', { name: 'Save name' }).click();
  assert.match(await page.locator('.space-card').innerText(), /Sample Deep work/);

  // Local state is explicit and inspectable.
  assert.match(await page.locator('.space-state-preview').textContent(), /"version": 1/);
  assert.match(await page.locator('.space-state-preview').textContent(), /Sample Deep work/);

  // Close the windows in the saved layout; leave an unrelated window open.
  await page.evaluate(() => {
    JoshOS.windows().filter((win) => ['home', 'terminal'].includes(win.appId))
      .forEach((win) => JoshOS.closeWindow(win));
    JoshOS.openApp('editor');
  });
  await page.waitForSelector('.window[aria-label="Text Editor"]');

  // Keyboard path: restore through search. The review must show what stays open.
  await page.keyboard.press(SHORTCUT);
  await page.locator('#launcher-input').fill('Restore space: Sample Deep work');
  await page.getByRole('option', { name: /Restore space: Sample Deep work/ }).waitFor();
  await page.keyboard.press('Enter');
  await page.waitForSelector('.space-review:not([hidden])');
  const review = await page.locator('.space-review').innerText();
  assert.match(review, /Restore review/);
  assert.match(review, /Will open/i);
  assert.match(review, /Home/);
  assert.match(review, /Terminal/);
  assert.match(review, /Stays open/i);
  assert.match(review, /Text Editor/);
  assert.match(review, /Nothing is closed/);

  await page.getByRole('button', { name: 'Confirm restore' }).click();
  const openApps = await page.evaluate(() => JoshOS.windows().map((win) => win.appId).sort());
  assert.ok(openApps.includes('editor'), 'unrelated open editor window must not be closed');
  assert.ok(openApps.includes('home'));
  assert.ok(openApps.includes('terminal'));

  // The saved positions are applied, not just the app list.
  const restoredStyle = await page.locator('.window[aria-label="Terminal"]').evaluate((el) => ({
    left: el.style.left,
    top: el.style.top,
    width: el.style.width,
    height: el.style.height
  }));
  assert.equal(restoredStyle.left, terminalSnapshot.x + 'px');
  assert.equal(restoredStyle.top, terminalSnapshot.y + 'px');
  assert.equal(restoredStyle.width, terminalSnapshot.w + 'px');
  assert.equal(restoredStyle.height, terminalSnapshot.h + 'px');

  // Saved spaces survive a reload (localStorage only).
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.home-app');
  await page.evaluate(() => JoshOS.openApp('spaces'));
  await page.waitForSelector('.window[aria-label="Spaces"] .space-card');
  assert.match(await page.locator('.space-card').innerText(), /Sample Deep work/);

  assert.deepEqual(pageErrors, [], 'Spaces produced no uncaught errors');
  await context.close();
}

async function main() {
  const server = await startServer(root);
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    args: ['--no-sandbox']
  });
  try {
    await runExplain(browser, server);
    await runSpaces(browser, server);
    console.log('PASS shell prototypes: Explain mode and Spaces layout review');
  } finally {
    await browser.close();
    await server.close();
  }
}

main().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
