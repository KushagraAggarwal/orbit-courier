import { expect, test } from '@playwright/test';
import { dailyMission } from '../web/src/daily.js';
import { shortest } from '../web/src/engine.js';

const directions = ['Up', 'Right', 'Down', 'Left'];

async function plot(page, commands) {
  for (const { dir, steps } of commands) {
    if (steps === 2) await page.getByRole('button', { name: '×2' }).click();
    await page.getByRole('button', { name: directions[dir], exact: true }).click();
  }
}
const button = (page, name) => page.getByRole('button', { name, exact: true });

test('the campaign supports hints, editing, collision recovery and saved stars', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Launchpad' })).toBeVisible();
  await expect(button(page, 'Launch')).toBeDisabled();
  await button(page, 'Hint').click();
  await expect(page.getByRole('status')).toContainText('Try →');
  await button(page, 'Up').click();
  await button(page, 'Launch').click();
  await expect(page.getByRole('status')).toContainText('was blocked');
  await page.getByRole('button', { name: /Remove command 1/ }).click();
  await expect(button(page, 'Launch')).toBeDisabled();
  await plot(page, Array.from({ length: 4 }, () => ({ dir: 1, steps: 1 })));
  await button(page, 'Launch').click();
  await expect(page.getByRole('dialog')).toContainText('Perfect delivery');
  await button(page, 'Next mission').click();
  await expect(page.getByRole('heading', { name: 'First turn' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'First turn' })).toBeVisible();
  await button(page, 'Missions').click();
  await expect(page.getByRole('button', { name: /Launchpad.*Best route/ })).toBeVisible();
});

test('daily puzzles can be completed, replayed and re-opened from the archive', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-12-03T04:00:00Z'));
  await page.goto('/');
  await button(page, 'Missions').click();
  await page.getByRole('button', { name: /Play Daily Challenges/ }).click();
  await expect(page.getByText('DAILY CHALLENGE · 2027-12-03')).toBeVisible();
  await expect(button(page, 'Next day')).toBeDisabled();
  await button(page, 'Previous day').click();
  await expect(page.getByText('DAILY CHALLENGE · 2027-12-02')).toBeVisible();
  await button(page, 'Next day').click();
  await expect(page.getByText('DAILY CHALLENGE · 2027-12-03')).toBeVisible();
  const archive = page.getByLabel('Daily archive · 366 puzzles');
  await expect(archive).toHaveAttribute('min', '2026-12-03');
  await expect(archive).toHaveAttribute('max', '2027-12-03');
  const date = '2027-12-02';
  await archive.fill(date);
  await expect(page.getByText('DAILY CHALLENGE · ' + date)).toBeVisible();

  const map = dailyMission(date);
  await plot(page, shortest(map, { pos: map.start, cargo: false }));
  await button(page, 'Launch').click();
  await expect(page.getByRole('dialog')).toContainText('Perfect delivery', { timeout: 12_000 });
  await button(page, 'Replay').click();
  await expect(page.getByText('DAILY CHALLENGE · ' + date)).toBeVisible();
  await expect(page.getByText('★ Best route', { exact: true })).toBeVisible();
  await expect(button(page, 'Launch')).toBeDisabled();

  await page.reload();
  await button(page, 'Daily Challenge').click();
  await archive.fill(date);
  await expect(page.getByText('★ Best route', { exact: true })).toBeVisible();
});

test('the narrow layout keeps flight controls inside the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await button(page, 'Daily Challenge').click();
  await expect(page.getByRole('group', { name: 'Mission map' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await button(page, '×2').click();
  await expect(button(page, '×2')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Right').click();
  await expect(page.getByRole('button', { name: /Remove command 1: right 2 tiles/ })).toBeVisible();
});
