import { expect, test } from '@playwright/test';

test.describe('Verified WebApp E2E Guardrails', () => {
  test('switches tabs cleanly, approves pending_review items, validates bad input, and emits 0 errors', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.goto('/');

    // Initial state
    await expect(page.getByTestId('panel-overview')).toBeVisible();
    await expect(page.getByTestId('count-active')).toHaveText('1건');
    await expect(page.getByTestId('count-review')).toHaveText('1건');

    // Switch to Review Queue tab and ensure previous panel is genuinely hidden
    await page.getByTestId('tab-review').click();
    await expect(page.getByTestId('panel-review')).toBeVisible();
    await expect(page.getByTestId('panel-overview')).toBeHidden();

    // Approve pending_review item
    await page.getByTestId('approve-rec-2').click();
    await expect(page.getByTestId('review-empty')).toBeVisible();
    await expect(page.getByTestId('count-active')).toHaveText('2건');
    await expect(page.getByTestId('count-review')).toHaveText('0건');

    // Switch to Import/Validation tab and verify Zod blocks bad input
    await page.getByTestId('tab-import').click();
    await expect(page.getByTestId('panel-import')).toBeVisible();
    await expect(page.getByTestId('panel-review')).toBeHidden();

    await page.getByTestId('input-name').fill('');
    await page.getByTestId('input-amount').fill('-500');
    await page.getByTestId('input-day').fill('45');
    await page.getByTestId('btn-submit-record').click();
    await expect(page.getByTestId('form-errors')).toBeVisible();

    // Submit valid record and verify return to overview with updated count
    await page.getByTestId('input-name').fill('Gemini Pro');
    await page.getByTestId('input-amount').fill('29000');
    await page.getByTestId('input-day').fill('3');
    await page.getByTestId('btn-submit-record').click();

    await expect(page.getByTestId('panel-overview')).toBeVisible();
    await expect(page.getByTestId('count-active')).toHaveText('3건');
    await expect(page.getByText('Gemini Pro')).toBeVisible();

    // Verify no horizontal overflow (especially on mobile project)
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    );
    expect(hasOverflow).toBe(false);

    // Zero console/page errors guardrail
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
