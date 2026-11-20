// TASK-020 browser check: the header store context fed by GET /iam/me, in a real browser at desktop and phone width.
import { axeViolations, expect, signIn, test } from './support/backend.js';

const header = (page) => page.locator('header.app-header');

test('one store: the header names it, with no switcher', async ({ page, backend }) => {
  backend.signedInWith(['s1']);
  await signIn(page);
  await expect(header(page)).toContainText('Store: Store S1');
  await expect(header(page).getByRole('button', { name: /^Store:|Choose store/ })).toHaveCount(0);
});

test('no stores: the header says so', async ({ page, backend }) => {
  backend.signedInWith([]);
  await signIn(page);
  await expect(header(page).getByText('No store access')).toBeVisible();
});

test('several stores: choose from the header, focus returns, and the choice is remembered', async ({ page, backend }, testInfo) => {
  backend.signedInWith(['s1', 's2', 's3']);
  await signIn(page);

  const trigger = header(page).getByRole('button', { name: 'Choose store' });
  await expect(trigger).toBeVisible();
  await trigger.click();
  const list = page.getByRole('list', { name: 'Your stores' });
  await expect(list.getByRole('button')).toHaveText([/Store S1\s+s1/, /Store S2\s+s2/, /Store S3\s+s3/]);
  // Fully on screen: the panel once opened past the left edge at phone width, hiding the store names.
  await expect(page.locator('.disclosure-panel', { has: list })).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: testInfo.outputPath('switcher-open.png') });

  await list.getByRole('button', { name: /Store S2/ }).click();
  const current = header(page).getByRole('button', { name: 'Store: Store S2' });
  await expect(current).toBeFocused();
  await expect(list).toBeHidden();

  await current.click();
  await expect(list.getByRole('button', { name: /Store S2/ })).toHaveAttribute('aria-current', 'true');
  await page.keyboard.press('Escape');
  await expect(current).toBeFocused();
  await page.screenshot({ path: testInfo.outputPath('switcher-chosen.png') });

  // The session lives in memory, so a reload signs out; the store choice survives in this browser.
  await page.reload();
  await signIn(page);
  await expect(header(page).getByRole('button', { name: 'Store: Store S2' })).toBeVisible();
});

test('a remembered store that is no longer granted is dropped', async ({ page, backend }) => {
  backend.signedInWith(['s1', 's2']);
  await signIn(page);
  await header(page).getByRole('button', { name: 'Choose store' }).click();
  await page.getByRole('list', { name: 'Your stores' }).getByRole('button', { name: /Store S2/ }).click();
  await expect(header(page).getByRole('button', { name: 'Store: Store S2' })).toBeVisible();

  backend.signedInWith(['s1', 's3']);
  await page.reload();
  await signIn(page);
  await expect(header(page).getByRole('button', { name: 'Choose store' })).toBeVisible();
});

test('the open switcher passes axe, colour contrast included', async ({ page, backend }) => {
  backend.signedInWith(['s1', 's2']);
  await signIn(page);
  await header(page).getByRole('button', { name: 'Choose store' }).click();
  await expect(page.getByRole('list', { name: 'Your stores' })).toBeVisible();
  expect(await axeViolations(page)).toEqual([]);
});
