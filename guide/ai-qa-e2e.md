### 6. End-to-end tests
**AI helps:** AI can use a browser, write Playwright tests and suggest a repair when a button has a new name.
**Typical trap:** “Self-healing” tests that are always green.

**Example prompt**

```
Write a Playwright test: the card is refused, the guest sees a
clear message, keeps the room, and can try again.
Find elements by role, label or text only. No sleep().
Run it 5 times and show the 5 results.
```

**A human must check:** Does the repair hide a real bug? If a button disappeared, that may be the bug.
The full step, with code
