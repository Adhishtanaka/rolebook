### 14. Accessibility
**AI helps:** AI finds missing labels, writes axe tests and suggests better HTML.
**Typical trap:** Extra ARIA code that makes the page worse than a simple `<button>`.

**Example prompt**

```
Check this booking form for keyboard and screen reader use.
Prefer normal HTML elements over ARIA. For each problem: who is
blocked, and the smallest fix.
```

**A human must check:** Use the page with the keyboard only, and with a screen reader. Read the picture descriptions.
The full step, with code
