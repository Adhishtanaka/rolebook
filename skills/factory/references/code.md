# How the code is built

## The way of a request

Middleware, controller, service, repository, database. Write them in `layers` of the part, in this order.

| Layer | Knows | Must not |
|---|---|---|
| Middleware | who is calling, limits, the shape of the input | know a rule of the app |
| Controller (or resolver, handler, command) | the protocol: status code, header, message | ask the database, decide a rule |
| Service | the rules: price, rights, dates, order of steps, transactions | know HTTP or SQL |
| Repository | how one real thing is stored and found | decide a rule, return things of the web |

- Input becomes a DTO at the door: check type, length and limits, and refuse unknown fields.
- Output is a DTO made by hand: only the fields that this caller may see. A database row never goes out, so a new column never leaks.
- DTOs are for the border of the program. Do not copy the same object three times between two functions inside.
- One repository for each real thing (bookings, rooms), with methods that say what they mean: `freeRooms(from, to)`. No general `Repository<T>` with `getAll`. If an ORM is used, the repository holds its queries and does not hide it behind a second one.
- The repository gets the person or the owner as an argument, so "forgot to check" cannot happen quietly.
- The service gets its repositories from outside, so a test can give it a small one. Database rules are still tested on a real database.
- Reads: each new query has its index, no query in a loop, a limit on each list. A soft delete is filtered in the repository, never in each screen. See `data.md`.
- The app with screens has the same idea: screens do not call `fetch`. One small client holds the calls and their types. It also cancels an older search when a new one starts. One `debounce` and one `throttle` for the whole app, not one for each screen.

## Small apps

Layers are always there, but they can be functions in a few files. If one is empty, leave it out and write the reason in `fewerLayers`: "One function and no data". The user sees the reason and approves it. Never add a layer that only passes things on.

## A rule that a machine checks

In the step `standards`, add a rule that a layer cannot be skipped, and run it with lint in `ci` and in `.factory/checks.json`. Take what fits the language: ESLint `no-restricted-imports` or dependency-cruiser (TypeScript), import-linter (Python), depguard (Go), ArchUnit (Java). Break it once on purpose and see it fail.

## In a review

Compare the code with `model.json`: the same layers, the same fields in and out, the same errors. If they differ, one of them is wrong. Say which. For each list and search, check the part "Lists, search and pages" of `design.md` in the running app.
