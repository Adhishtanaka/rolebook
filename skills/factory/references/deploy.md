# Deploy rules

## Script and host

- Each app gets its own `scripts/deploy.sh` with `migrate`, `release` and `rollback`, for the host the user chose.
- The user logs in to the host themselves. Never ask for a password or a key in the chat or the page. Use secret names only.
- If there is no host account yet, say so. Set the check to `ok: false` and list it in `notTested`. Never pretend that a deploy happened.
- Anything that costs money or deletes data gets its own question, with the price or what is lost.

## Staging

- Staging is deployed through the pipeline, not by hand.
- Build the image once. Staging and production get the same image digest.
- Run the smoke test after each deploy. It checks the version first.
- Practise the rollback and one restore. Record the measured time.

## Production

**Only the user starts production.**

- The production job runs only by `workflow_dispatch` ("Run workflow"). A push or merge must not start it.
- Never trigger it: not with `gh`, not with the API, not with `deploy.sh`. The same is true for rollback, production flags, data repair and deleting data: you write the script or the command, the user runs it.
- Never hold a production write key.
- In the launch review, give the "Run workflow" page in `links`, and say which digest to use: `{"label": "Run workflow (production)", "url": "https://github.com/<owner>/<repo>/actions/workflows/deploy.yml"}`
- In other steps (rollout, bug check, read-new, contract), give the same link in the chat, or as a markdown link in a decide `summary`. Then end your turn and wait until the user says the run is done.
- After the run, you run only the read-only smoke test and report the result. If it fails, tell the user how to roll back.
