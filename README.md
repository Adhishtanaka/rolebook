# Role Book

Role Book is a Claude Code plugin that builds an app with you, one step at a time.

You can vibe code an app in an evening. Then a customer wants to cancel, or two people book the same chair, and nobody planned for it. Role Book makes Claude do the boring parts too: requirements, data, design, security, tests, release. You make the decisions, in a page in your browser.

![Clicking through every page of Role Book with a barber shop project](docs/rolebook.gif)

The project in the picture is a booking website for a barber shop.

## How to use it

You need Claude Code and Node 20.11 or newer. Install it once:

```
claude plugin marketplace add Adhishtanaka/rolebook
claude plugin install rolebook@rolebook
```

Then open Claude Code in the folder of your app and say what you want:

```
/rolebook:factory new "booking website for a barber shop"
```

Your browser opens with the first question. If you take a break, run `/rolebook:factory` to go on where you stopped.

It also works on an app you already have:

```
/rolebook:factory feature "cancel a booking"
/rolebook:factory bug "price is one night too low"
/rolebook:factory migrate "money as whole cents"
```

## How it works

Every step goes the same way:

1. Claude asks you questions, with options and the one it recommends.
2. You choose.
3. Claude does the work: a document, a diagram, a screen or code.
4. You see what changed and what was not checked. Approve it, or ask for changes.

Nothing moves on until you approve. Small app? Set a step to light or skip it. A few, like tests and backups, can't be skipped.

Seven roles share the work: product manager, designer, tech lead, security, developer, QA and DevOps. Each one is a Claude agent, and you can pick its model. Developers work in separate git worktrees, and the agent that reviews code is never the one that wrote it.

An app can have several repos, for example a server, a website and two phone apps: put one folder for each in the project folder, and every slice says which one it changes. The Screens page then has a button for each app. A check can also start a phone app on a simulator or emulator and put a picture of it in the review.

The page runs on your own computer, and your answers are plain files in your project, in `.factory/`. Role Book needs no other packages.

It has limits. It is made for one user, and a real cloud deploy has not been tested yet. The phone check is new. It has run from start to end on one Mac, with a real iOS simulator and a real Android emulator; not on Linux or Windows, and not on a real phone. The [manual](docs/manual.md) has the full list and everything else.

## Contribute

I'd love some help. If something breaks or confuses you, [open an issue](https://github.com/Adhishtanaka/rolebook/issues) and say what you did and what you saw. That alone is useful.

Want to change the code? Fork it, make your change, run the tests and send a pull request:

```
node --test
```

The best first contribution is to build something small with it and tell me where it got annoying.

## License

[MIT](LICENSE)
