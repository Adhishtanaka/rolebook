# Design that fits this app

Read this before you draw a screen, and again before you call it done. It counts for the drawing and for the built app.

## 1. Decide before you draw

Write three lines in `docs/ui.md`. If they would fit any other app too, write them again.

- **Job.** A tool where people work (tables, forms, daily use): quiet, dense, familiar, nothing that only looks nice. A page that must win somebody (home, prices, booking): one strong idea, big type, a real picture of the thing. Reading (help, articles): 65 to 75 letters in a line. One app can have all three. Decide it for each screen.
- **World.** What does the subject look like in real life? Its materials, signs, paper, colors, words. A barbershop has painted window letters, a chair, a pole, a price board. Take color, type and shapes from there, not from "what apps look like".
- **The one thing to remember.** One bold choice for the app. All the rest is calm.

## 2. Do not do this

These make an app look like every other generated app:

- rows of equal cards with an icon, a title and two lines. A list, a table or a price board is often better. Cards only for things that people compare or open.
- cards in cards, a border and a shadow on the same box, one radius on everything
- gradients as decoration, gradient text, glass, glow, a colored line on the side of a box
- a small label in capitals above each title, numbers 01 02 03 where there is no order, a big number with a small label
- a grey or gradient box where a picture belongs. Draw the thing (`shapes`), use the real photo, or leave the picture out.
- emoji as icons, an arrow behind each link, one word of the title in another color
- cream paper with a serif and orange, or black with one neon color, when the subject does not ask for it
- empty space at the side because three things sit in a grid for four

## 3. Make it clear

- **Order.** Each screen has one main action, and it is the only filled button. Squint: is the most important thing still the first thing?
- **Type.** One or two families, 3 to 5 sizes with clear steps between them. Text at least 16px on a phone. Numbers in columns have the same width.
- **Space.** Small inside a group, two or three times more between groups. Not the same gap everywhere.
- **Color.** Text 4.5 to 1 or more against its ground. The main color means "you can press this" and nothing else. Never color alone: add a word.
- **Words.** A button says what happens: "Book this cut", not "Submit". The same action keeps the same name to the end: "Cancel visit", then "Visit cancelled". An error says what went wrong and what to do now. An empty screen says how to start.
- **States.** Normal, hover, focus, pressed, off, loading, empty, error, no permission. While loading, show the shape of what comes. Keep what the user typed after an error.
- **Motion.** 150 to 250 ms, only to show what changed. None when the person asked for less motion.
- **Phone.** 360px wide without scrolling sideways, 44px to press. Long names, long words and 0, 1 and 1000 things must fit.

## 4. Lists, search and pages

Ask for each list: how many rows after one year?

| Rows | What it needs |
|---|---|
| always under about 10 | nothing. Say in the review why it stays short |
| more than one screen | pages, or "Show more". A sort order that people expect |
| people look for one thing in it | a search box above the list, and the number of results |
| people narrow it down | filters that can be seen and cleared, for example day, barber, status |

- **Search.** Wait 250 to 300 ms after the last key (debounce), then ask once. Cancel the older request, or ignore its answer: a slow old answer must not replace a new one. Enter searches at once. From 1 or 2 letters on. Keep the old rows while the new ones load, so nothing jumps.
- **Nothing found** is not the same as empty. Say what was searched and give one button to clear it.
- **Pages.** The server cuts the list, never the browser: a highest limit (for example 100), a fixed order with the id as the last key. New rows come in often: use a cursor, not a page number. Show "1 to 20 of 134" if counting is cheap. A new search starts at page 1.
- **Address.** Search, filters and page are in the URL, so Back, reload and a shared link work.
- **Scroll, resize, drag.** At most once per frame or per 100 ms (throttle), or better `IntersectionObserver`. "Show more" is a real button, also when it loads by itself.
- **Buttons that send.** Off while sending, and the server has a key against double sending. Debounce does not stop a double payment.
- **Screen reader.** The number of results is said (`role="status"`). The focus stays in the search box.
- **Server.** An index for the search and for the order, a limit of requests per person, and the search text only as a parameter. Test it with 10,000 rows, not with 5.

In the drawing: `Search` and `Pages` really work on the rows of `data`. Write enough rows to see it, 8 or more, with one long name.

## 5. Look at it, then fix it

Open the drawing at 1440 and 360 wide. Answer each with yes, or change it:

1. Cover the name. Can you still see what this app is about?
2. Is there one clear first thing on each screen?
3. Could one box, line, color or sentence go away? Remove it.
4. Does each list that grows have search and pages, and a "nothing found"?
5. Do all texts fit, also the longest one?
6. Can you do the main job with the keyboard only, and see where you are?
