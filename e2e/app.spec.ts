import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  // 404/500 are expected by negative tests; the browser logs them as failed resources.
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });
  if (!process.env.E2E_LIVE) {
    await page.route('https://jsonplaceholder.typicode.com/**', async (route) => {
      const url = route.request().url().replace('https://jsonplaceholder.typicode.com', 'http://localhost:3999');
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': '*', 'access-control-allow-headers': '*' } });
      const response = await route.fetch({ url });
      await route.fulfill({ response, headers: { ...response.headers(), 'access-control-allow-origin': '*' } });
    });
  }
});
test.afterEach(() => expect(errors).toEqual([]));

const go = async (page: Page, name: string) => {
  await page.getByRole('navigation').getByRole('link', { name, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
};

test('run suite, file a bug, export reports, persist after reload', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Run all tests' }).click();
  await expect(page.getByRole('status')).toBeHidden({ timeout: 45000 });
  await expect(page.getByTestId('stat-Not executed')).toHaveText('0');
  if (!process.env.E2E_LIVE) {
    // The local stand-in accepts invalid POST bodies, so exactly those two QA rules fail.
    await expect(page.getByTestId('stat-Failed')).toHaveText('2');
    await expect(page.getByTestId('stat-Passed')).toHaveText('16');
  }
  await page.screenshot({ path: 'screenshots/dashboard.png', fullPage: true });

  await go(page, 'Test Cases');
  await page.screenshot({ path: 'screenshots/test-cases.png' });
  await go(page, 'Test Execution');
  await page.getByRole('button', { name: 'Open TC-012 execution' }).click();
  await page.screenshot({ path: 'screenshots/execution-detail.png' });
  await page.getByRole('button', { name: 'Create bug report' }).click();
  await page.getByRole('button', { name: 'Save bug' }).click();
  await go(page, 'Bug Reports');
  await expect(page.getByRole('cell', { name: 'BUG-001', exact: true })).toBeVisible();

  await go(page, 'Reports');
  for (const [button, magic] of [['Download Excel', 'PK'], ['Download PDF', '%PDF'], ['Execution history CSV', '\ufeff"Execution ID"'], ['Test cases CSV', '\ufeff"Test Case ID"'], ['Bug reports CSV', '\ufeff"Bug ID"']]) {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: button }).click()]);
    expect((await readFile(await dl.path(), 'utf8')).startsWith(magic)).toBe(true);
    if (button === 'Download PDF') await dl.saveAs('screenshots/sample-report.pdf');
  }

  await page.reload();
  await go(page, 'Bug Reports');
  await expect(page.getByRole('cell', { name: 'BUG-001', exact: true })).toBeVisible();
});

test('every HTTP method works from the builder', async ({ page }) => {
  await page.goto('/#/builder');
  const cases = [['GET', '/posts/1', '', '200'], ['POST', '/posts', '{"title":"a","userId":1}', '201'], ['PUT', '/posts/1', '{"id":1,"title":"b"}', '200'], ['PATCH', '/posts/1', '{"title":"c"}', '200'], ['DELETE', '/posts/1', '', '200']];
  await page.getByRole('tab', { name: 'Body' }).click();
  for (const [method, url, body, status] of cases) {
    await page.getByLabel('HTTP method').selectOption(method);
    await page.getByLabel('Request URL').fill(url);
    await page.getByLabel('JSON request body').fill(body);
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByText(new RegExp(`^${status}( \\w+)?$`)).first()).toBeVisible();
  }
  await page.screenshot({ path: 'screenshots/request-builder.png', fullPage: true });
});

test('network failure is Blocked, theme persists, pages fit a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.route('**/posts**', (r) => r.abort());
  await page.goto('/#/test-cases');
  await page.getByRole('button', { name: 'Run TC-001' }).click();
  await expect(page.getByRole('dialog').getByText('Blocked', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create bug report' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
  for (const name of ['Dashboard', 'Request Builder', 'Test Cases', 'Test Execution', 'Bug Reports', 'Collections', 'Reports', 'Settings']) {
    await page.getByRole('button', { name: 'Toggle navigation' }).click();
    await go(page, name);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  }
  await page.screenshot({ path: 'screenshots/mobile-dark.png' });
});

test('collections: create, save, export, import', async ({ page }) => {
  await page.goto('/#/collections');
  await page.getByRole('button', { name: 'New collection' }).click();
  await page.getByLabel('Collection name').fill('Smoke');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export' }).first().click()]);
  await page.getByLabel('Import Postman v2.1').setInputFiles(await dl.path());
  await expect(page.getByRole('heading', { name: 'REST API Testing - JSONPlaceholder' })).toHaveCount(2);
  await page.screenshot({ path: 'screenshots/collections.png' });
});

test('edit, delete, rename, settings and data actions', async ({ page }) => {
  const dialog = page.getByRole('dialog');
  await page.goto('/#/bugs');
  await page.getByRole('button', { name: 'New bug' }).click();
  await page.getByRole('button', { name: 'Save bug' }).click();
  await expect(dialog.getByRole('alert')).toContainText('required');
  await dialog.getByLabel('Bug title').fill('Manual bug');
  await dialog.getByLabel('Steps to reproduce').fill('1. Do it');
  await dialog.getByLabel('Actual result').fill('Broke');
  await page.getByRole('button', { name: 'Save bug' }).click();
  await page.getByRole('button', { name: 'Edit BUG-001' }).click();
  await dialog.getByLabel('Status').selectOption('Closed');
  await page.getByRole('button', { name: 'Save bug' }).click();
  await expect(page.getByRole('cell', { name: 'Closed' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete BUG-001' }).click();
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('No bugs reported')).toBeVisible();

  await go(page, 'Test Cases');
  await page.getByRole('button', { name: 'Edit TC-001' }).click();
  await dialog.getByLabel('Test scenario').fill('Renamed scenario');
  await page.getByRole('button', { name: 'Save test case' }).click();
  await page.getByLabel('Search test cases').fill('Renamed');
  await expect(page.getByText('1 of 18 shown')).toBeVisible();
  await page.getByRole('button', { name: 'View TC-001' }).click();
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await page.getByRole('button', { name: 'Delete TC-001' }).click();
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('0 of 17 shown')).toBeVisible();

  await go(page, 'Collections');
  await page.getByRole('button', { name: 'Rename REST API Testing - JSONPlaceholder' }).click();
  await dialog.getByLabel('Collection name').fill('Renamed');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('button', { name: 'Delete Renamed' }).click();
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('No collections')).toBeVisible();

  await go(page, 'Settings');
  await page.getByLabel('API base URL').fill('nope');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByRole('alert')).toContainText('valid');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export data' }).click()]);
  await page.getByRole('button', { name: 'Reset demo configuration' }).click();
  await dialog.getByRole('button', { name: 'Reset' }).click();
  await page.getByRole('button', { name: 'Clear execution history' }).click();
  await dialog.getByRole('button', { name: 'Clear history' }).click();
  await page.getByLabel('Import data').setInputFiles(await dl.path());
  await dialog.getByRole('button', { name: 'Replace data' }).click();
  await go(page, 'Test Cases');
  await expect(page.getByText('17 of 17 shown')).toBeVisible();
});
