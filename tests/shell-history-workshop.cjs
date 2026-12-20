// Browser smoke tests for S0-D06 Settings history and S0-D07 Workshop/delight.
//
// Run: node tests/shell-history-workshop.cjs

const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./shell-server.cjs');

const root = path.resolve(__dirname, '..');

async function newPage(browser, server) {
  const context = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.route('**/tracker.js', (route) => route.abort());
  await page.goto(server.url, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.home-app');
  await page.waitForTimeout(900);
  await page.evaluate(() => {
    document.querySelectorAll('.notification').forEach((node) => node.remove());
  });
  return { context, page, pageErrors };
}

async function runHistoryMigration(browser, server) {
  const { context, page, pageErrors } = await newPage(browser, server);

  // Simulate data from an earlier Stage 0 shell: old wallpaper names, a legacy
  // accent value and an unversioned history array.
  await page.evaluate(() => {
    localStorage.setItem('joshos.wallpaper', JSON.stringify('pine'));
    localStorage.setItem('joshos.accent', JSON.stringify('#48c39f'));
    localStorage.setItem('joshos.settingHistory', JSON.stringify([{
      id: 'legacy-1',
      at: '2026-12-19T10:00:00Z',
      label: 'Legacy theme change',
      source: 'Legacy prototype',
      before: { theme: 'dark' },
      after: { theme: 'light' }
    }]));
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.home-app');
  await page.evaluate(() => JoshOS.openApp('history'));
  const historyApp = page.locator('.window[aria-label="Settings History"]');
  await historyApp.waitFor();

  const migrated = await page.evaluate(() => ({
    wallpaper: JSON.parse(localStorage.getItem('joshos.wallpaper')),
    accent: JSON.parse(localStorage.getItem('joshos.accent')),
    history: JSON.parse(localStorage.getItem('joshos.settingHistory')),
    migration: JSON.parse(localStorage.getItem('joshos.settingsMigration'))
  }));
  assert.equal(migrated.wallpaper, 'dusk');
  assert.equal(migrated.accent, 'amber');
  assert.equal(migrated.history.version, 1);
  assert.equal(migrated.history.undo.length, 1);
  assert.ok(migrated.migration.notes.some((note) => /pine/.test(note)));
  assert.ok(migrated.migration.notes.some((note) => /unversioned settings-history/.test(note)));

  const text = await historyApp.innerText();
  assert.match(text, /Migration applied/);
  assert.match(text, /Legacy theme change/);
  assert.match(text, /Settings undo is not a system rollback/);

  assert.deepEqual(pageErrors, [], 'migration produced no uncaught errors');
  await context.close();
}

async function runHistoryFlow(browser, server) {
  const { context, page, pageErrors } = await newPage(browser, server);

  await page.evaluate(() => JoshOS.openApp('settings'));
  const settings = page.locator('.window[aria-label="Settings"]');
  await settings.waitFor();
  await settings.getByRole('button', { name: 'Light', exact: true }).click();
  await settings.getByRole('button', { name: 'High', exact: true }).click();
  await settings.getByRole('button', { name: 'Jade', exact: true }).click();
  await settings.getByRole('button', { name: 'Open history' }).click();

  const historyApp = page.locator('.window[aria-label="Settings History"]');
  await historyApp.waitFor();
  assert.equal(await page.locator('.history-entry').count(), 3);
  assert.match(await page.locator('.history-toolbar').innerText(), /Next undo: Accent amber → jade/i);
  assert.match(await historyApp.innerText(), /not a system rollback/i);

  // Preview the latest undo state without committing it.
  const firstEntry = page.locator('.history-entry').first();
  await firstEntry.getByRole('button', { name: 'Preview previous state' }).click();
  await page.waitForSelector('.history-preview-banner');
  assert.equal(await page.evaluate(() => JoshOS.accent()), 'amber');
  assert.equal(await page.evaluate(() => JoshOS.settingsHistory().undo.length), 3);
  assert.match(await page.locator('.history-preview-banner').innerText(), /Previewing: Accent amber → jade/i);

  await page.getByRole('button', { name: 'Stop preview' }).click();
  assert.equal(await page.evaluate(() => JoshOS.accent()), 'jade');
  assert.equal(await page.locator('.history-preview-banner').count(), 0);

  // Undo, redo, then a new change must clear the redo stack.
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  assert.equal(await page.evaluate(() => JoshOS.accent()), 'amber');
  let history = await page.evaluate(() => JoshOS.settingsHistory());
  assert.equal(history.undo.length, 2);
  assert.equal(history.redo.length, 1);

  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  assert.equal(await page.evaluate(() => JoshOS.accent()), 'jade');
  history = await page.evaluate(() => JoshOS.settingsHistory());
  assert.equal(history.undo.length, 3);
  assert.equal(history.redo.length, 0);

  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  history = await page.evaluate(() => JoshOS.settingsHistory());
  assert.equal(history.redo.length, 1);
  await page.evaluate(() => JoshOS.setTheme('dark', 'Test'));
  history = await page.evaluate(() => JoshOS.settingsHistory());
  assert.equal(history.redo.length, 0);
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
  assert.match(await page.locator('.history-entry').first().innerText(), /Theme light → dark/i);

  assert.deepEqual(pageErrors, [], 'history flow produced no uncaught errors');
  await context.close();
}

async function runWorkshop(browser, server) {
  const { context, page, pageErrors } = await newPage(browser, server);

  await page.evaluate(() => JoshOS.openApp('workshop'));
  const workshop = page.locator('.window[aria-label="Workshop"]');
  await workshop.waitFor();
  const editor = page.locator('#workshop-recipe');
  const status = page.locator('.workshop-status');

  const initialText = await workshop.innerText();
  assert.match(initialText, /Guardrails:/);
  assert.match(initialText, /No AppFactory code or unlicensed assets are copied/);
  assert.match(initialText, /Delight packs/);

  // Unsafe or unknown recipe keys are rejected.
  await editor.fill(JSON.stringify({
    $schema: 'josh-os.stage0.theme-recipe/v1',
    name: 'Bad recipe',
    settings: { theme: 'light', dangerous: '<script>' }
  }));
  await workshop.getByRole('button', { name: 'Preview recipe' }).click();
  assert.match(await status.innerText(), /Unsupported setting: dangerous/);
  assert.equal(await page.evaluate(() => JoshOS.settingsPreview()), null);

  // Guided sample: load and preview, then stop and apply.
  await workshop.getByRole('button', { name: /Load & preview: Sample · Morning Paper/ }).click();
  assert.match(await editor.inputValue(), /"wallpaper": "paper"/);
  assert.match(await workshop.locator('.workshop-preview').innerText(), /Previewing: Sample · Morning Paper/);
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light');
  await workshop.getByRole('button', { name: 'Stop preview' }).click();
  assert.equal(await page.evaluate(() => JoshOS.settingsPreview()), null);

  await workshop.getByRole('button', { name: /Load & preview: Sample · Morning Paper/ }).click();
  await workshop.getByRole('button', { name: 'Apply recipe' }).click();
  assert.equal(await page.evaluate(() => JoshOS.theme()), 'light');
  assert.equal(await page.evaluate(() => JoshOS.wallpaper()), 'paper');
  assert.match(await status.innerText(), /Applied recipe/);
  const history = await page.evaluate(() => JoshOS.settingsHistory());
  const applied = history.undo[history.undo.length - 1];
  assert.equal(applied.label, 'Recipe · Sample · Morning Paper');
  assert.equal(applied.source, 'Workshop');
  assert.equal(applied.after.theme, 'light');
  assert.equal(applied.after.wallpaper, 'paper');

  // Export is a local JSON download.
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    workshop.getByRole('button', { name: 'Export JSON' }).click()
  ]);
  assert.equal(download.suggestedFilename(), 'josh-workshop-recipe.json');

  // Calm mode suppresses nonessential notifications and sound previews.
  await workshop.getByRole('button', { name: /Calm mode:/ }).click();
  assert.equal(await page.evaluate(() => JoshOS.calmMode()), true);
  await page.evaluate(() => {
    document.querySelectorAll('.notification').forEach((node) => node.remove());
    JoshOS.notify('Test', 'nonessential');
  });
  await page.waitForTimeout(60);
  assert.equal(await page.locator('.notification').count(), 0);
  await page.evaluate(() => JoshOS.notify('Test', 'important', true));
  await page.waitForTimeout(60);
  assert.equal(await page.locator('.notification').count(), 1);
  assert.match(await page.locator('.notification').innerText(), /important/);
  assert.equal(await workshop.getByRole('button', { name: 'Preview chime' }).isDisabled(), true);

  await workshop.getByRole('button', { name: /Calm mode:/ }).click();
  assert.equal(await page.evaluate(() => JoshOS.calmMode()), false);
  await workshop.getByRole('button', { name: 'Sound: soft chime' }).click();
  assert.equal(await page.evaluate(() => JoshOS.soundPack()), 'chime');
  await workshop.getByRole('button', { name: 'Preview chime' }).click();
  assert.match(await status.innerText(), /Played the original chime preview|suppressed by calm mode or unavailable/);

  // The wallpaper pack updates the recipe, not the committed desktop.
  await workshop.getByRole('button', { name: 'Use dusk wallpaper in the recipe' }).click();
  assert.match(await editor.inputValue(), /"wallpaper": "dusk"/);
  await workshop.getByRole('button', { name: 'Reset to current' }).click();
  assert.match(await editor.inputValue(), /"wallpaper": "paper"/);

  // Closing the Workshop while it owns a preview must not leave the preview applied.
  await workshop.getByRole('button', { name: /Load & preview: Sample · Jade Focus/ }).click();
  assert.notEqual(await page.evaluate(() => JoshOS.settingsPreview()), null);
  await page.evaluate(() => {
    const windows = JoshOS.windows();
    const workshopWindow = windows.find((win) => win.appId === 'workshop');
    if (workshopWindow) JoshOS.closeWindow(workshopWindow);
  });
  assert.equal(await page.evaluate(() => JoshOS.settingsPreview()), null);

  assert.deepEqual(pageErrors, [], 'Workshop produced no uncaught errors');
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
    await runHistoryMigration(browser, server);
    await runHistoryFlow(browser, server);
    await runWorkshop(browser, server);
    console.log('PASS shell prototypes: settings history, migration and Workshop guardrails');
  } finally {
    await browser.close();
    await server.close();
  }
}

main().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
