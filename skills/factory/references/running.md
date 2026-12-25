# Where it runs

Read the part of each `runs.on` that the user chose. One computer with Docker Compose, or a managed host, is enough for most new apps. Kubernetes needs somebody who looks after it: say that and the price before the user chooses.

Always: a health check that really touches what the program needs, a limit for memory, the same image in staging and production, secrets from outside, logs to stdout, and a way back that was tried.

## Docker

- Build in one stage, run in another small one. Not as root (`USER`). `.dockerignore` has `.env` and `.git`.
- Pin the base image, best by digest, and let a bot suggest updates.
- The program gets the stop signal itself, finishes open requests and ends.

## Docker Compose

- `healthcheck` on each service, and `depends_on` with `condition: service_healthy`. Without it, "started" is not "ready".
- Data in named volumes. `docker compose down -v` deletes them.
- Only the door to the internet has `ports`.

## Kubernetes

- `requests` and `limits` for memory, `requests` for cpu. Over the memory limit the pod is stopped. Over a cpu limit it only gets slow.
- Three checks for three questions: startup (is it still starting?), readiness (may it get requests?), liveness (must it start again?). Liveness never asks the database: if the database is slow, all pods would start again.
- Two or more copies and a `PodDisruptionBudget` for what must not stop. A stop waits for open requests.
- Not as root, no new rights, all capabilities dropped: the "restricted" standard. Its own service account.
- A `Secret` is not encrypted by default, only encoded. Use the secret manager, or turn on encryption.
- See a change before it is made: `kubectl diff`. Exit code 0 is no change, 1 is a change, more than 1 is an error. The user runs `apply`.
- Back: `kubectl rollout undo`. It does not turn back a migration.
- Migrations run as one job before the new pods, and the old version must still work with the new tables.

## Serverless

`limits`: longest time and memory of one call. Say what the first slow start means for the user, and how many connections the database gets when many run at once.

## Managed, computer, device

Managed: who updates it, and what the plan costs at 10 times more users. Computer: who sees that it is down. Device: the old version stays there, so the server must understand it for a time that you write down.
