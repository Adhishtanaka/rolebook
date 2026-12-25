## Step 5 User interface (UI)

### Before AI
A designer made screens in a tool like Figma. Developers rebuilt them by hand. Details were lost between the two.

### With AI
You can make a working prototype in hours and test it with users. AI also writes component documentation and first accessibility checks. People still judge if the screen is clear.

### Example: room booking app

**Example prompt**

```
Build the "choose dates and room" screen only.
Use our existing components in src/components. Do not add
a new UI library.

Show all states: loading, no rooms free, network error,
room taken while the guest was choosing, success.

Accessibility: works with keyboard only, every input has a
visible label, errors are text and not only red colour.

Then list what you could NOT check yourself.
```

#### A human must check
- Use the screen with only the keyboard. Then try it with a screen reader.
- Try it on a cheap phone with a slow network.
- Watch one person who has never seen the app book a room. Do not help them.
- Is the total price, with tax, clear before payment?

### What goes wrong, and how to prevent it

| What goes wrong | How to prevent it |
|---|---|
| The screen looks good but only the success state works. | List every state in the prompt. Check each one yourself. |
| AI says it is accessible, but it is not. | Use an automatic tool and also test by hand. Tools find only part of the problems. |
| Every AI screen has its own style. | Give it your components and design rules. Refuse new styles. |

### Checklist
- All states built
- Keyboard test done
- One real user watched
- Existing components used

The full step without AI, with real code
