import { expect, test, type Browser, type Page } from '@playwright/test';

// Two real browsers play a round against each other through the production build.
// 2D graphics keep the run fast and deterministic in headless CI.

async function newPlayer(browser: Browser, path = '/'): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addInitScript(() => {
    localStorage.setItem('gmm.settings', JSON.stringify({ graphics: '2d', sfx: false, music: false, reducedMotion: true }));
  });
  const page = await context.newPage();
  await page.goto(path);
  return page;
}

async function setupProfile(page: Page, name: string) {
  await page.getByRole('button', { name: /tap to enter/i }).click({ timeout: 15_000 }).catch(() => undefined);
  await page.getByLabel('Display name').fill(name);
  await page.getByRole('button', { name: /save & continue/i }).click();
}

test('two players complete a round with a simultaneous reveal', async ({ browser }) => {
  const alice = await newPlayer(browser);
  await setupProfile(alice, 'Alice');
  await alice.getByRole('button', { name: /play now/i }).click();

  const codeButton = alice.getByRole('button', { name: /room code/i }).first();
  await expect(codeButton).toBeVisible({ timeout: 10_000 });
  const code = ((await codeButton.textContent()) ?? '').trim();
  expect(code).toMatch(/^[A-Z0-9]{6}$/);

  const bob = await newPlayer(browser, `/r/${code}`);
  await setupProfile(bob, 'Bob');
  await expect(bob.getByText('Waiting room')).toBeVisible({ timeout: 10_000 });

  await alice.getByRole('button', { name: /i’m ready/i }).click();
  await bob.getByRole('button', { name: /i’m ready/i }).click();
  await alice.getByRole('button', { name: /start the game/i }).click();

  const qa = alice.locator('h2').first();
  const qb = bob.locator('h2').first();
  await expect(qa).toBeVisible();
  await expect(qa).toHaveText((await qb.textContent()) ?? '');

  // Alice: own answer A, prediction B.
  await alice.getByRole('radio').nth(0).click();
  await alice.getByRole('tab').nth(1).click();
  await alice.getByRole('radio').nth(1).click();
  await alice.getByRole('button', { name: /lock in answers/i }).click();
  await expect(bob.getByText(/has locked in|locked in/i).first()).toBeVisible();

  // Bob: own answer B, prediction A.
  await bob.getByRole('radio').nth(1).click();
  await bob.getByRole('tab').nth(1).click();
  await bob.getByRole('radio').nth(0).click();
  await bob.getByRole('button', { name: /lock in answers/i }).click();

  await expect(alice.getByText(/round sync code/i)).toBeVisible();
  await expect(alice.getByRole('button', { name: /see round results/i })).toBeEnabled({ timeout: 10_000 });
  await expect(bob.getByRole('button', { name: /see round results/i })).toBeEnabled({ timeout: 10_000 });
  await alice.getByRole('button', { name: /see round results/i }).click();
  await expect(alice.getByText(/round results/i)).toBeVisible();
});
