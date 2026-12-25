## QA 6. End-to-end tests
**What:** a robot uses the real web page like a person: click, type, read.
**When:** every PR for the few most important paths, all of them at night. **Who:** developer or QA engineer.

### How to add it

1. `npm init playwright@latest`
2. Choose 5 to 10 paths where a failure stops the business: search, book, pay, payment fails, cancel, sign in.
3. Find elements like a user does: by label, button name or heading. Not by CSS class.
4. Save a trace when a test fails. You can then watch what happened.

### Example
The happy path is in stage 12. QA also tests the unhappy path. The video gives the same example for a QA engineer: test the checkout, **including a payment that fails**.

**playwright.config.ts**

```
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  retries: process.env.CI ? 1 : 0,        // a test that needs a retry is reported as "flaky"
  use: { baseURL: process.env.BASE_URL ?? 'http://localhost:3000', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
});
```

**e2e/payment-fails.spec.ts**

```
import { expect, test } from '@playwright/test';

test('UC-2 5a: card is refused, the guest can try again', async ({ page }) => {
  await page.goto('/rooms/lake-view?from=2027-06-01&to=2027-06-03');
  await page.getByLabel('Card number').fill('4000 0000 0000 0002');   // the test card your provider refuses
  await page.getByRole('button', { name: /pay/i }).click();

  await expect(page.getByRole('alert')).toContainText('Your card was refused');
  await expect(page.getByText('We keep the room for you')).toBeVisible();
  await expect(page.getByRole('button', { name: /pay/i })).toBeEnabled();
});
```

### Problems and fixes

| Problem | Fix |
|---|---|
| `sleep(5000)` in tests: slow, and still sometimes red | Wait for what the user sees: `await expect(...).toBeVisible()` |
| 300 E2E tests take 2 hours | Move rules to unit and API tests. E2E only proves that the parts are connected |
| Tests break when a designer changes a class name | Use role, label and text |
| Test is red but nobody can see why | Upload the trace and screenshot as a CI artifact |

### Done when
- The main paths, good and bad, are covered
- It runs on a desktop and a phone size
- Flaky tests have an owner

AI-STEP: ai-qa-e2e
