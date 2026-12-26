# Role Book manual

Every detail. For the short version, read the [README](../README.md).

A Claude Code plugin that builds an app with you, one step at a time. Claude prepares options. You decide in a local web page, the workspace. Claude makes the result, and you approve it before the next step.

## Requirements

- Node 20.11 or newer
- Claude Code

No other packages.

## Install

```
claude plugin marketplace add Adhishtanaka/rolebook
claude plugin install rolebook@rolebook
```

Or load your own copy of the code for one session:

```
claude --plugin-dir /path/to/rolebook
```

## Use

Run these inside Claude Code, in the folder of your app.

| Command | What it does |
|---|---|
| `/rolebook:factory new "room booking app"` | Build a new app |
| `/rolebook:factory feature "cancel a booking"` | Add a feature |
| `/rolebook:factory bug "price is one night too low"` | Fix a bug |
| `/rolebook:factory migrate "money as whole cents"` | Run a migration |

Run `/rolebook:factory` with nothing after it to continue after a break.

You can also use it on an app that was not made with the factory. Claude reads the code first.

## Workspace

A small local server runs in the background. The workspace page stays open between gates. It opens with your **inbox**. On top it says in a few sentences what you are building. Below is everything that waits for you, the most urgent first, and why. You answer one question at a time.

| Key | What it does |
|---|---|
| J and K, or the arrows | Next or previous thing in the inbox |
| Enter, Esc | Open, go back |
| A, B, C | Pick an answer. Then Enter for the next question |
| / | Write to Claude |
| Ctrl K or Cmd K | Find anything |

The workspace has kanban boards, a Gantt chart (the example plan and what really happened), the process, a page for each of the 7 roles, and the project model: requirements, use cases, ER, state, system and trace diagrams, screens, threats, tests and slices. Every ID is a link. Press Ctrl K (or Cmd K) to find anything. At the bottom of every page is a prompt bar (press `/`). It knows the page you are on and the file behind it. With `+` you add items, project files, or files and pictures from your computer (up to 10 MB each, also with paste or drag). You can leave details empty: Claude asks for them. Files that you add are saved in `.factory/attachments/`, which is not in Git. "Send now" pauses an open question, so Claude does your request first. All requests and answers are on the page Requests.

| You want to | Where |
|---|---|
| Add a requirement, use case, field, screen, threat or test | The button on that page, or the prompt bar |
| Remove a part, for example the load balancer | System and API, then the part, then Change or remove. The bar shows what depends on it |
| Choose or change the programming language | Claude always asks in the step Architecture. Later: System and API |
| Change how it looks | Design: an editor with screens, layers, zoom and properties. Change text, color, size or place, then send your changes with the prompt bar |
| Check that no use case is forgotten | Use cases: accounts from sign-up to deletion, and the life of each table |
| Report or fix a bug | Bugs: who is hit, what it hurts, how far it reaches, and how far the fix is. When all steps are done, this starts a new bug run |
| See how the app can be attacked | Threats: a risk map, and for each attack each step of it, what is sent, where it is stopped, and the test that proves it |
| See what is inside a part | System and API: click the app to open its page with its screens and what each button calls, the server to see the way of a request, a store to see what it holds, and where each one runs |
| Choose the model for a role | Tools, Team |
| Look at the folders and the code | The file icon at the top: it opens the folder tree on the right. A click opens the file, like in a code editor. You also see what is not committed yet. It is read-only, follows `.gitignore`, and hides keys |
| Look for known security holes (CVE) | Page Threats, "Check now". It checks libraries (from the lock files), languages and tools (from `.nvmrc`, Dockerfile, compose files or the plan). It sends only public names and versions to osv.dev, nvd.nist.gov and endoflife.date |
| See the secrets | Secrets, settings. Only names, never values |
| See what a change did | The review, or Changes for every older version |

A review is one screen: pictures of changed screens with a slider for before and after, questions about single lines of code, what to look at first, what changes (before and after), and your decision at the side. Each line under Details opens: what it touches, the changed lines, what each role says, and the proof. Each answer gets a hash made from the files, your answer and the hash before it. If a file changes while you read it, your approval is refused and you see the new version.

## Tools, permissions and the command log

The page Tools has a table: tools (git, gh, gcloud, aws, az, docker, kubectl, terraform, phones, packages) and roles. For each role choose Off, Read only, Read and ask, or Allow. At first, reading is allowed, a change asks you, and dangerous commands (force push, delete of cloud resources, print of secrets, erasing a phone simulator, `adb shell`) are always blocked. Only a table that you saved on the page counts: if a file is changed in another way, the safe rules are used.

Every Bash command that Claude or an agent runs in the project is in the list Commands: who, what, allowed or blocked, result and last lines. Text that looks like a key is hidden. The list stays on your computer (`.factory/commands.jsonl`, not in Git).

This works with a hook of the plugin, only inside Role Book projects. It reads the text of a command. It stops mistakes, but not a program that hides what it does: `npm run deploy` can call `aws` inside. So give the cloud login itself few rights too. "Allow" never goes around the settings of Claude Code.

GitHub: the same page gets issues with the label `rolebook`, check results and review comments, when you press the button. It can send a draft pull request, only after you saw the exact text and pressed the button. It uses your own `gh` login, and never merges.

## Tokens and money

The top bar shows what today's tokens of this project cost at API prices, an estimate. The tab Usage on the page Tools has the last 14 days, each role and model, and your own daily limit, which only warns. It reads only the numbers from the session files of Claude Code, never the text.
To see the 5 hour and 7 day limits of a Pro or Max plan, add `scripts/statusline.mjs` as your status line: the tab shows the text to copy.

## Any kind of app

In the first step you choose what you build: website, desktop app, mobile app, command line tool or API, in any language. Screens are shown in the right frame, and tests and release follow the kind. Claude writes the screens as short JSON (`docs/ui/prototype.json`) and the plugin draws one HTML file from it, which uses fewer tokens. So for a native app it is a drawing.

On the page Design you change a screen by hand. Claude makes exactly your changes. You can also write a note on a part to say what you wish in words.

The screens that Claude draws follow `skills/factory/references/design.md`: a look that fits the subject, buttons that say what happens, and search, pages and "nothing found" for each list that grows. In the drawing, search and pages really work. `draw` prints what is weak, for example a button "Submit".

## Policies

The page Policies shows the policies of your app and their links, the official rules of the services you use, and the rules of the project. Launch waits until each needed policy has a link. Drafts by Claude are not legal advice.

## Data, calls and hosts

The app can use SQL, document databases (MongoDB, Firestore, DynamoDB), key-value, search, vector and file stores, and REST, GraphQL, RPC, WebSocket, events and webhooks. It can run on one computer, with Docker, Docker Compose or Kubernetes, serverless or managed. You choose in the steps Data, Architecture and API, and one simple option is always there. Each kind has its own rules, for example a limit for each list in a document, a time limit for each RPC, and memory limits and health checks for Kubernetes.

The code is built in layers: middleware, controller, service, repository, with DTOs at the door. A very small app may have fewer, with a reason that you approve. Role Book helps to design for Kubernetes and writes the files. It does not start or read a cluster: you do that.

## 29 skills and 8 agents

There is one skill for each phase of the guide, `skills/01-problem-definition` to `skills/29-maintenance`. You can also use a phase skill alone, without a factory run.

| Agent | Model |
|---|---|
| product-manager | opus |
| ux-designer | opus |
| tech-lead | opus |
| security | opus |
| developer | sonnet |
| qa-engineer | sonnet |
| devops-engineer | sonnet |
| router | haiku |

These are the first values. Change them on the page Tools, Team. A new model counts for the next agent that starts. A hook refuses an agent of Role Book that starts with another model, and saves which agents ran and how long.

The main session is the coordinator. The router sorts requests and GitHub items. Opus agents plan and review. Sonnet agents code and test. The reviewer is always a new agent that did not write the work.

## Building with worktrees

The tech lead cuts the build into slices. Slices that touch different files run at the same time, at most 3 developers. Each developer works in its own git worktree and branch `slice/<S-id>-<name>`. Each slice is reviewed, approved by you, and only then merged.

The commands that prove a slice (tests, lint, types) are in `.factory/checks.json`. You approve that file once. `scripts/check.mjs` runs exactly these commands in the worktree and ties the result to the commit. If a check fails, if something is not committed, or if the code changed after the check, the review does not open. If a change touches the checks themselves, the review warns you. After 3 rounds of fixing, Claude stops and asks you.

The commands run on your computer with your rights, so read the file before you approve it. Claude Code also asks you before the script runs.

## The example

`examples/roombook.model.json` is a full project model of the RoomBook app from the guides (SQL, REST, Docker). `examples/chat.model.json` is a small chat app with MongoDB, Redis, GraphQL, WebSocket, gRPC, events and Kubernetes.

## How a step works

1. **Decide.** The page shows questions, options and a recommendation. You answer.
2. Claude makes the document, diagram, prototype or code. Some steps also get a second reviewer that did not write the work.
3. **Review.** The page shows the files, the checklist with proof, and what was not checked. You approve or ask for changes.
4. Claude continues by itself after you press the button.

The first step, Size, sets each later step to full, light or skip. Some steps cannot be skipped, for example tests and backups.

## Order of steps for a new app

Size, 1 to 11, 14, 15, Build (12 and 13), 17, 16, 18 to 21, 22 (staging), 23 to 26, 27 and 28 (practice on staging), Launch, Production check, 29.

The numbers are the phase numbers of the guide. The order is different for these reasons:

- The guide has no coding phase. So there is one Build step, done in small slices.
- Git and CI come before coding.
- The Dockerfile comes before the image.
- Rollback, monitoring, alerts and backups come before production.
- Launch is a go or not yet gate before production. Only you start the production deploy.

## Where files are saved

All files are in your app folder.

- `.factory/`: state, your answers and the review files. Keep it in Git.
- `.factory/chain.jsonl` and `.factory/objects/`: the hash history, with a copy of each reviewed file.
- `.factory/local.json`: the page port and secret token. Git ignores it.
- `docs/`, `db/`, `scripts/` and others: the results of the steps.

## Update the guides

`guide/`, `data/phases.json`, `data/roles.json`, `data/feeds.json`, `data/flows.json` and the 29 phase skills are made from your HTML guides and `flow.excalidraw`. Do not edit them by hand. After you edit a guide, run this in the plugin folder, with the folder that holds these files:

```
node scripts/extract.mjs <folder>
```

## Tests

```
node --test
```

## Limits

- One user.
- The design editor (open a screen on the Screens page) changes the prototype, not the running app. Claude puts the changes into the real code.
- It is not a place to store secret values. It lists them and says where they are.
- One open page for each project.
- A real cloud deploy was never tested. Your first real app is the first test of that part.
- The approval rule is not a security lock, and the hash history is not signed. It shows changes made by accident, not by somebody who rebuilds the whole chain. A person or program that can edit the state files by hand can get around it.
- "Only you start production" is a rule that Claude follows. To enforce it, do not give Claude a token that can run your workflows.
