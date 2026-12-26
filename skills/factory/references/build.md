# Build in slices

A slice is one small behaviour that works and can be checked. The tech lead plans (Opus). Developers code (Sonnet), each in its own git worktree.

## Before the first slice

- The `setup` step must have made the git repo and the first commit (with several repos: in each repo folder). Without them there are no worktrees. If the repo or the commit is missing, do that first and tell the user.
- `.claude/worktrees/` is in `.gitignore`.
- `.factory/checks.json` exists and the user approved it. Usually it is a file of the `ci` review (or of the first review of a feature or bug run). The commands run only after that approval. So a slice review that itself brings a new or changed `checks.json` has no check result that one time, and the page says so: say it in the summary too. `check.mjs` needs git 2.36 or newer. It holds the commands that prove a slice, and the time limit in seconds:

```json
{"checks": [{"name": "All tests", "command": "npm test", "timeout": 600}, {"name": "Lint", "command": "npm run lint", "timeout": 120}, {"name": "Types", "command": "npm run typecheck", "timeout": 120}]}
```

`logs` is optional but wanted: files where the app writes during the checks. The review shows the new lines, errors first. Make the browser tests write the console to a file, and the server too. The files must be ignored by Git.

```json
{"checks": [], "logs": [{"name": "Browser console", "file": "logs/console.log", "kind": "browser"}, {"name": "Server", "file": "logs/server.log", "kind": "server"}]}
```

A phone app can have a phone check. `command` builds it, then the engine installs the app, starts it, looks that it still runs after 5 seconds and takes a picture to `docs/shots/<S-id>/`. `app` is the built `.app` folder or `.apk` inside the work tree, `id` is the bundle or package id. The time limit covers the build and the run.

```json
{"checks": [{"name": "App on iPhone", "repo": "app-ios", "command": "<build command>", "phone": "ios", "app": "build/App.app", "id": "com.example.app", "timeout": 900},
  {"name": "App on Android", "repo": "app-android", "command": "./gradlew assembleDebug", "phone": "android", "app": "app/build/outputs/apk/debug/app-debug.apk", "id": "com.example.app", "timeout": 900}]}
```

It uses its own simulator, `Role Book iPhone`, and starts the first Android device read-only on its own port, so the user's devices are not changed. See platforms.md for what it does not prove.

These commands run on the user's computer, so only the exact version that the user approved is used. If it must change, put it in the files of the next review and say why. No check may deploy, push, delete or use real data.

## Several repos

One project can have several repos, for example a server, a website and two apps. The project folder holds `.factory`, `docs` and one folder for each repo (`backend/`, `web/`, `app-customer/`), each with its own `.git`. The project folder may be a git repo too, for the plan files, with the repo folders in its `.gitignore`. Every direct child folder with a `.git` counts, except names that start with a dot.

- Each slice changes one repo: write `"repo": "backend"` on it in `model.json`. A slice without `repo` is one of the project folder. When the project folder is not a git repo itself, `repo` is needed before the slice goes to `review`. A behaviour over two repos is two slices joined with `needs`, the server first.
- `isolation: "worktree"` works only for the repo of the session. For a repo folder, the tech lead makes the work tree, from the project folder: `git -C backend worktree add ../.claude/worktrees/S-1 -b slice/S-1-name`, and tells the developer its full path. Call the developer without `isolation`.
- Save the diff from the project folder, so its paths start with the folder of the repo: `git -C backend diff --no-renames --src-prefix=a/backend/ --dst-prefix=b/backend/ HEAD...slice/S-1-name > docs/slices/S-1.diff` (`HEAD` is the main branch of that repo).
- A check in `checks.json` can have `"repo": "backend"` or a list: it runs only for slices of those repos, in the work tree of the slice. A check without `repo` runs for every slice, a check with `repo` never for a slice of the project folder. A slice with no check cannot be proven.
- Merge, `worktree remove` and `branch -d` happen in that repo (`git -C backend ...`). The plan files are committed only if the project folder is a repo.

## Decide gate

Send `rolebook:tech-lead` to plan the slices: id (`S-1`), one behaviour, the files it touches, tests, and what must be done first (`needs` in `model.json`: the page draws slices without a `needs` between them next to each other).

Ask the user for two things:

1. The list of slices, in order. Write the full list in the question text, because only that text and the chosen label are saved. After the answer, save the list in the test plan and in `model.json` `slices`.
2. Choices about the stack and the test levels that are still open.

The first slice is a thin path through the whole app: screen or request, logic, database, answer. It runs alone. Each later slice adds one behaviour.

## Which slices run together

- Slices that touch different files and do not need each other may run at the same time.
- At most 3 developer agents at once.
- Two slices with the same file, or a shared migration, run one after the other.

## For each slice

1. Set the slice to `doing` in `model.json`. Commit the main folder.
2. Start `rolebook:developer` with `isolation: "worktree"` in the Agent call. Tell it: the slice, its files, the branch `slice/<S-id>-<name>` made from main, its own database name and port (for example `app_s2` on 5434), the decisions and the requirement files.
3. The developer writes a failing test, sees it red, writes the smallest code, runs all tests, lint and type check, and commits on its branch.
4. `rolebook:qa-engineer` checks the tests in that worktree.
5. A new `rolebook:tech-lead` reviews the diff. Use `security` too for login, money or permissions. It did not write the code.
6. The developer fixes the real findings in the worktree. Run all tests again.
7. Commit the slice on its branch. If a screen changed: take the pictures with the project's own browser tool, before and after, and save them in the main folder in `docs/shots/<S-id>/`. No tool? Then write `noShots`. Save the diff in the main folder: `git diff main...slice/<S-id>-<name> > docs/slices/<S-id>.diff`.
   Then run the checks at exactly this commit, from the main folder:

   ```
   node "${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs" <S-id> <worktree path>
   ```

   Claude Code asks the user before it runs, because it starts commands of the project. A red check, or files that are not committed: fix, commit, save the diff again, check again. Any new commit makes the old result worthless, and the gate refuses it.
8. Set the slice to `review` in `model.json`. Open the review gate with `"more": true`. One gate at a time. `files` has the saved diff, and the changed files once they exist in the project folder.
9. Only after the user approves: merge.

Agents do not edit `.factory/` and do not run the engine. You update `model.json`: slice status (`todo`, `doing`, `review`, `done`) and test status (`planned`, `red`, `green`) with its `file`.

## Merge, after approval

1. Commit the main folder (`.factory/`, the diff, the slice docs). Check that no secret is staged.
2. `git merge --no-ff --no-commit slice/<S-id>-<name>`
3. Run the full test suite.
4. Green: set the slice to `done`, commit, then `git worktree remove <path>` and delete the branch with `git branch -d`.
5. Conflict or red: `git merge --abort`. Fix in the worktree (merge main into the branch there), review again, and ask the user again. An old approval does not cover new code.

Never push unless the user agrees.

After a break, `status` and `context build` show the slices that are already approved. `git worktree list` shows open work.

## The review file of a slice

It has `more`, `slice` (with the slice id, so the page can show what it covers), `logic`, `roles`, and the 4 slice checks, copied exactly. It has no `accepted`.

```json
{
  "more": true,
  "slice": "1 of 3: S-1 search rooms",
  "branch": "slice/S-1-search-rooms",
  "summary": "Search works from the request to the database.",
  "files": ["docs/slices/S-1.diff"],
  "checks": [
    {"item": "new tests were seen red first", "ok": true, "proof": "npm test before the code: 1 failed, expected 200, got 404"},
    {"item": "all tests pass, old tests not edited", "ok": true, "proof": "npm test: 4 passed. No old test in git diff"},
    {"item": "reviewed in a fresh context", "ok": true, "proof": "new tech-lead agent: nothing serious found"},
    {"item": "small change, one behaviour", "ok": true, "proof": "git diff --stat: 2 files, 60 lines"}
  ],
  "findings": [],
  "notTested": ["Speed with many rooms"],
  "shots": [{"title": "Search with 3 rooms", "after": "docs/shots/S-1/search.png", "note": "The first screen of the app."}],
  "asks": [{"id": "sort", "role": "DEV", "title": "The cheapest room is first", "text": "Nobody decided the order. Keep the price?", "file": "src/search.ts", "line": 14}],
  "logic": [{"title": "Searching", "before": "The search page did not exist.", "after": "A guest gives two dates and sees only free rooms.", "why": "REQ-1", "refs": ["REQ-1", "UC-1"]}],
  "roles": [
    {"role": "DEV", "ok": true, "note": "The date check is in one place and is used by the API too."},
    {"role": "PM", "ok": true, "note": "Rooms are sorted by price. Nobody decided this: tell us if you want another order."},
    {"role": "QA", "ok": true, "note": "Tested the first and last day of a stay."},
    {"role": "OPS", "ok": true, "note": "No new setting and no migration."},
    {"role": "TL", "ok": true, "note": "Follows the design document."},
    {"role": "SEC", "ok": true, "note": "Input is checked. The page shows no personal data."}
  ]
}
```

## Last review

When all slices are approved and merged, open one more review **without** `more` and `slice`. It uses the full checklist of the step and `accepted`. Its files include:

- the traceability table: each requirement, its test, the result
- the test report, with the list of parts that are not tested

Now `model.json` must pass for tests: each must-have and each high threat has a green test.

## Test rules

- Expected results come from the requirements, never from the code.
- Never edit or delete an old test without asking the user.
- No fix without a test.
- Do not skip tests, add retries or raise time limits.
- Break the code on purpose once, see that a test fails, and put it back.
- Test database rules on a real database, not on a fake one.
- Tests for money, dates and permissions are never skipped.
