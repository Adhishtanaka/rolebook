# What the user builds: web, desktop, mobile, cli, api

The user chooses this in the first step (`kinds` in `size.decide.json`). More than one is possible. Any language is fine: the user decides it in the step `design`. The guide's example is a web app, so change these points for the other kinds. Say in `size` which steps do not fit and size them `skip`, if they may be skipped.

| | web | desktop | mobile | cli | api |
|---|---|---|---|---|---|
| Screens | pages, phone size first | windows, menus, dialogs, tray | screens, system back, permissions | commands: help, a good run, an error, a long run | none: write `notes.noScreens` |
| Frame of the prototype | browser | desktop window | phone | terminal | none |
| Test | browser tests | the framework's UI test tool | simulator or device tests | run the program: output, exit code, pipes | calls against a running server |
| Pictures for a review | browser | the app window | simulator | the terminal text as a picture, or `noShots` | `noShots` |
| Release | deploy | signed installer, update channel | store review, staged release | package registry or signed binary | deploy |
| Rollback | old version or flag | update to the old version: it needs time | a new build: a store cannot take an app back, so use flags | publish a fixed version, mark the bad one | old version |
| Stored with the user | cookies, `localStorage`, `sessionStorage`, IndexedDB: a part of kind `browser` | keychain, settings, files | keychain, settings, database on the phone | keychain, settings file | nothing |
| Logs | server log, browser console | log file, crash report | device log, crash report | stderr and `--verbose` | server log |
| Policies | privacy, terms, cookies | privacy, licence | the same, and the store rules | licence | terms of the API, limits |

## Rules for every kind

- Each screen in `model.json` has `kind` when the product has more than one kind.
- The prototype is one JSON file, drawn as one HTML file, for all kinds (`kind` on a screen). For desktop and mobile it is a drawing of the native app, and you say so. For a cli, each screen is the text of one command in a `Terminal` part.
- No server? Write `notes.noEndpoints` with the reason. The parts are then the program, its files and the systems it calls.
- Old versions stay on the computers and phones of users. So a changed file format or API must work with the old version too.

## Desktop

Ask which systems (macOS, Windows, Linux), signing, how it updates, where files are saved, and what works offline. Signing keys are secrets. Check: high contrast, keyboard, a second screen, sleep and wake, no rights to write.

## Mobile

Ask iOS, Android or both, native or shared code, the oldest version, push messages and offline use. Check: small and large text, rotation, a lost network, a refused permission, the app closed by the system. Store rules change: open the official page and check it before the launch. Only the user sends a build to a store.

A check in `.factory/checks.json` can run the app on a simulator or emulator (see build.md). It proves that the app builds, installs, starts and still runs after 5 seconds, with a picture and the log. It does **not** prove that a button works: add the project's UI tests (Maestro, XCUITest, Espresso, Flutter, Detox) as normal checks. iOS needs a Mac with Xcode. Android needs Android Studio with one virtual device.

## Command line tool

Check: `--help` and `--version`; exit code 0 only when it worked; results on stdout, messages on stderr; works in a pipe and without colors (`NO_COLOR`); asks before it deletes, with `--yes` for scripts; `--json` if other programs read it; Ctrl+C leaves nothing half done.
