## QA 14. Accessibility tests
**What:** can people use the app with a keyboard only, a screen reader, large text or low vision? The common standard is WCAG. It is called "a11y" for short.
**When:** for each new or changed screen. **Who:** developer first, then QA by hand. If possible, a person who uses these tools every day.

### How to add it

1. `npm install --save-dev @axe-core/playwright`
2. Add one automatic check for each important page. It runs with the E2E tests.
3. Do the hand check below. A tool finds only a part of the problems.

### Example

**e2e/a11y.spec.ts**

```
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

for (const path of ['/', '/rooms/lake-view', '/bookings']) {
  test(`no accessibility errors on ${path}`, async ({ page }) => {
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(violations).toEqual([]);
  });
}
```

| By hand, 15 minutes | Good result |
|---|---|
| Put the mouse away. Book a room with Tab, Enter and arrow keys | You can finish, and always see where you are |
| Set the browser to 200% zoom | Nothing is cut off |
| Turn on a screen reader (VoiceOver, NVDA) | Each field has a name. Errors are read out loud |
| Look at the page in grey | "Taken" and "free" are still different: text, not only colour |

The video gives a good last question before you ship a screen: could someone who uses only a keyboard really get through it?

### Problems and fixes

| Problem | Fix |
|---|---|
| `<div onClick>` as a button: the keyboard cannot reach it | Use `<button>` |
| Red border is the only sign of an error | Add text, and connect it to the field with `aria-describedby` |
| Automatic test is green, so "we are accessible" | The hand check is still needed |

### Done when
- No automatic errors on the main pages
- The main path works with keyboard only
- Text and contrast are good at 200% zoom

AI-STEP: ai-qa-a11y
