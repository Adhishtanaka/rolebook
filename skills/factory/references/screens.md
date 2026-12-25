# Screens as short JSON

Write `docs/ui/prototype.json`. `draw` makes `docs/ui/prototype.html` from it: styles, clicks, phone size and all states included. Write only what is on the screen. A full example: `${CLAUDE_PLUGIN_ROOT}/examples/roombook.ui.json`.

```json
{
  "title": "RoomBook", "look": "clear-blue", "vars": { "accent": "#1d4ed8", "accentInk": "#ffffff" },
  "nav": [["Search", "SCR-SEARCH"], ["Sign in", "SCR-LOGIN"]],
  "data": { "rooms": [{ "name": "Lake view room", "price": "$42" }, { "name": "Hill house", "price": "$58" }] },
  "parts": { "RoomCard": { "Card": [{ "Picture": "{name}" }, { "Heading": "{name}" }, "{price} a night", { "Button": "Open", "go": "SCR-ROOM" }] } },
  "screens": {
    "SCR-SEARCH": {
      "parts": [{ "Title": "Find a room" }, { "Grid": [{ "Each": "rooms", "show": { "RoomCard": "", "name": "{name}", "price": "{price}" } }] }],
      "states": { "loading": [{ "Title": "Find a room" }, { "Loading": 3 }], "error": [{ "Alert": "Search does not work now. Try again." }, { "Same": "" }] }
    },
    "SCR-LOGIN": [{ "Title": "Sign in" }, { "Form": [{ "Field": "Email", "type": "email" }, { "Button": "Sign in", "tone": "main", "go": "SCR-SEARCH" }] }]
  }
}
```

A part is `{"Name": value, "setting": ...}`: the name comes first. Plain text is a `Text` part.

| Parts | Value | Settings |
|---|---|---|
| `Row` `Stack` `Grid` `Split` `Card` `Form` `List` | a list of parts. `Split`: a wide and a narrow side | |
| `Band` | a list of parts, on a color from side to side | `tone`: `main` for dark with light text |
| `Dialog` | a list of parts | `name`, `title`. Opened with `"open": "<name>"` |
| `Title` `Heading` `Terminal` | text. `Terminal` keeps line breaks | |
| `Picture` | what the picture shows | `shapes`, `size` (`"320 180"`) |
| `Search` | the label | `of`: a list in `data`. `hint`. It filters the rows while you type |
| `Pages` | how many rows on one page | `of`: the same list |
| `Choose` | the label | `options`, `value`, `off` (a list of options that cannot be chosen): for times, sizes, days |
| `Text` `Badge` `Alert` | text | `tone` |
| `Button` | text | `tone`, `go`, `open`, `close`, `off` |
| `Link` | text | `go`, `open` |
| `Field` | the label | `type`, `value`, `hint`, `error`, `options` (a list to choose from) |
| `Table` | a list of column names | `rows`, or `each` (a data list) with `cells`. A cell is text or a part |
| `Loading` | how many grey blocks | |
| `Line` | `""` | |
| `Each` | the name of a list in `data` | `show`: one part, `{field}` is filled in |
| `Same` | `""`, only in a state: all parts of the normal screen | |

- `tone`: main, plain, danger, good, warn, soft. `type`: text, email, password, date, time, number, tel, search, textarea, check.
- `go`: a screen, a state (`"SCR-ROOM/error"`) or `"back"`.
- A screen is a list of parts, or `{parts, states, nav, kind}`. Draw `loading`, `empty` and `error` for every screen where the model says what they show. `nav`: another menu, or `false`.
- `shapes` draw the thing itself, simple and flat: `[["rect", x, y, width, height, "line"], ["circle", cx, cy, r, "accent"], ["path", "M20 90 L160 30", "ink", 6]]`. The last text is a color of the look (ground, panel, ink, soft, line, accent, accentInk), a number after it draws a line and not a filled shape. Rows of `data` can hold their own `shapes`: `{"Picture": "{name}", "shapes": "{art}"}`.
- `Search` and `Pages` belong to `Each`, and to a `Table` with `each`, on the same screen. Put `Search` above the list, `Pages` below it, and 8 or more rows in `data`.
- `parts` at the top are your own parts. Make one as soon as the same group is there twice. Its settings, and `{value}`, are filled in.
- Look: `look` is an id in `data/looks.json`, `vars` changes it, `style` changes one kind of part everywhere (`{"Button": {"border-radius": "99px"}}`), `css` changes one part (`"css": {"background": "var(--accent)"}`). Use these to give the app its own character: a drawing with only the defaults looks like every other app. `title` in `vars` is the size of the big title. How to decide all this: `design.md` in this folder.

## Small changes

Change only the lines in question with Edit. Then `draw`. Never write the file again from the start.
Ids in the HTML are places in the JSON: `SCR-ROOM/2/0` is part 0 inside part 2 of the screen, `SCR-ROOM@error/1` is part 1 of its error state, `SCR-ROOM/1:3` is row 3 made by `Each` or `Table` (change `data` or `show`). Own parts count from their own first part.

Something is needed that no part can do? Say it in the review. Do not write it into the HTML: the next `draw` removes it.
