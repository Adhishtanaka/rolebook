# `.factory/model.json`

One file with every requirement, use case, table, state, API, screen, threat, test, slice and bug, with links between them. The engine checks it. The workspace draws ER, state, use case, system and trace diagrams from it, so you do not draw those by hand.

Full examples: `${CLAUDE_PLUGIN_ROOT}/examples/roombook.model.json` (SQL and REST) and `chat.model.json` next to it (MongoDB, GraphQL, WebSocket, gRPC, events, Kubernetes). They are long: search them for one item, do not read them whole.

Check it with `node "${CLAUDE_PLUGIN_ROOT}/scripts/factory.mjs" model`. A review gate is refused while it has broken links or missing parts for the approved steps.

## When each section is written

| Step | Sections |
|---|---|
| `requirements` | `requirements` |
| `use-cases` | `actors`, `usecases` |
| `data` | `tables`, `states` |
| `design` | `parts` |
| `api` | `endpoints`, `flows` |
| `ui` | `screens` |
| `threats` | `threats` |
| `build` | `slices`, `tests` |
| `secrets` | `settings` |
| `launch` | `policies` |
| bug `report` | `issues` |
| feature `requirement` | `requirements`, `actors`, `usecases` |
| feature `build` | `slices`, `tests` |

`issues` (bugs) is written when a bug is found. `settings` starts with the first setting that the code reads, not only in the step `secrets`. In a feature run, also update the other sections that the feature changes.

## One example for each section

The file is one object. Each section is a list. `notes` is the only other key.

```json
{
  "requirements": [{"id": "REQ-3", "title": "A room has no two active bookings for one night", "kind": "function", "priority": "must", "check": "Two requests at once: one 201, one 409"}],
  "actors": [{"id": "A-GUEST", "title": "Guest", "kind": "person"}],
  "usecases": [{"id": "UC-2", "title": "Book a room", "actor": "A-GUEST", "others": [], "reqs": ["REQ-3"], "before": "Signed in", "after": "One booking",
    "steps": ["Guest confirms", "System saves the booking"],
    "failures": [{"id": "1a", "if": "Guest clicks twice", "then": "One booking"}],
    "whatIf": {"empty": "n/a: a button", "wrong": "n/a: a button", "late": "n/a: no time limit", "twice": "1a", "together": "1a", "notAllowed": "n/a: own booking", "halfway": "n/a: one insert", "offline": "1a", "down": "n/a: no other system"}}],
  "tables": [{"id": "bookings", "title": "bookings", "store": "sql", "purpose": "One stay", "fields": [{"name": "id", "type": "uuid", "pk": true}, {"name": "status", "type": "text", "values": ["pending", "confirmed"]}], "life": {"create": "UC-2", "see": "UC-2", "change": "UC-2", "delete": "n/a: kept for tax"}, "rules": ["No double booking"], "indexes": ["bookings_guest_idx"]}],
  "states": [{"id": "ST-BOOKING", "title": "Booking status", "table": "bookings", "field": "status", "start": "pending",
    "states": [{"name": "pending"}, {"name": "confirmed", "end": true}],
    "moves": [{"from": "pending", "to": "confirmed", "on": "Payment is good", "who": "Payment provider"}]}],
  "parts": [{"id": "P-BROWSER", "title": "Browser", "kind": "browser", "keeps": [{"in": "cookie", "name": "session", "what": "Who is signed in", "until": "Sign out, or 30 days", "rule": "HttpOnly, Secure, SameSite=Lax"}], "connects": [{"to": "P-WEB", "how": "opens and runs"}]},
    {"id": "P-API", "title": "API server", "kind": "app", "tech": "TypeScript, Node 22", "note": "Two copies",
    "layers": [{"id": "session", "kind": "middleware", "title": "Sign-in check", "does": "Reads the session cookie", "fails": "401"}, {"id": "controller", "kind": "controller", "title": "Controller", "does": "Picks the service and the status code"}, {"id": "service", "kind": "service", "title": "Service", "does": "Price, dates, who owns it", "fails": "404 or 409"}, {"id": "repository", "kind": "repository", "title": "Repository", "does": "The only place with SQL"}],
    "runs": {"on": "docker", "copies": 2, "memory": "512 MB", "health": "GET /healthz", "update": "One copy at a time"}, "connects": [{"to": "P-DB", "how": "SQL", "ifDown": "Answer 500 and alert"}]},
    {"id": "P-DB", "title": "Database", "kind": "store", "type": "sql", "tech": "PostgreSQL 17", "backup": "Every night, kept 30 days", "runs": {"on": "managed"}}],
  "endpoints": [{"id": "API-BOOK", "title": "Book a room", "method": "POST", "path": "/v1/bookings", "part": "P-API", "who": "Signed-in guest", "usecases": ["UC-2"], "tables": ["bookings"],
    "takes": {"name": "BookRoom", "fields": [{"name": "room_id", "type": "uuid", "rule": "a room that exists"}]}, "gives": {"name": "BookingView", "fields": [{"name": "id", "type": "uuid"}]}, "through": {"session": "", "controller": "", "service": "Calculates the price", "repository": "One insert"}, "errors": [{"code": 409, "when": "room_taken"}]}],
  "screens": [{"id": "SCR-ROOM", "title": "Room", "part": "P-WEB", "usecases": ["UC-2"], "actions": [{"on": "Book this room", "calls": "API-BOOK", "sends": {"room_id": "n/a: the room of this page"}, "then": "The booking page", "fails": "\"Your card was refused. No money was taken\""}], "shows": {"loading": "Button is off", "empty": "n/a: form", "error": "Say if money was taken"}, "goesTo": []}],
  "flows": [{"id": "SEQ-1", "title": "Book a room", "usecase": "UC-2",
    "steps": [{"from": "A-GUEST", "to": "P-API", "text": "Presses Book", "ref": "API-BOOK"}, {"from": "P-API", "to": "P-DB", "text": "Saves the booking"}, {"from": "P-API", "to": "A-GUEST", "text": "201, booking number", "back": true}],
    "paths": [{"id": "1a", "title": "Guest clicks twice", "after": 2, "ends": true, "steps": [{"from": "P-API", "to": "A-GUEST", "text": "The same booking", "back": true}]}]}],
  "policies": [{"id": "POL-PRIVACY", "kind": "app", "topic": "privacy", "title": "Privacy policy", "url": "https://example.com/privacy", "status": "ready"}, {"id": "POL-STRIPE", "kind": "service", "title": "Stripe: restricted businesses", "url": "https://stripe.com/legal/restricted-businesses"}, {"id": "POL-PII", "kind": "rule", "title": "Personal data is deleted after 2 years", "covers": ["bookings"], "note": "Decided in the step data"}],
  "threats": [{"id": "THR-T", "title": "Guest chooses the price", "stride": "Tampering", "attack": "Sends total = 1", "defence": "Server calculates", "severity": "high", "likelihood": "high", "impact": [{"area": "money", "level": "high", "text": "A guest pays 1 cent for a week"}], "touches": ["API-BOOK"],
    "steps": [{"from": "attacker", "to": "P-API", "text": "Sends the request with an own price", "sends": "POST /v1/bookings {\"total\": 1}"}, {"from": "P-API", "to": "attacker", "text": "Refuses it", "sends": "422", "back": true}], "stop": {"step": 1, "layer": "controller"}, "without": "A week costs 1 cent"}],
  "tests": [{"id": "TEST-RACE", "title": "Two at once, one wins", "type": "integration", "covers": ["REQ-3", "THR-T"], "file": "test/bookings.test.ts", "status": "green"}],
  "slices": [{"id": "S-1", "title": "Book a room", "covers": ["UC-2"], "needs": [], "status": "done"}],
  "issues": [{"id": "BUG-142", "title": "One night too low", "severity": "SEV2", "status": "open", "covers": ["REQ-3"], "affected": "37 of 1,204 bookings", "cause": "Nights were counted in hours", "impact": [{"area": "money", "level": "high", "text": "37 guests paid one night too little"}], "note": "Steps, expected and actual"}],
  "settings": [{"id": "SET-1", "name": "DATABASE_URL", "title": "Database address and password", "secret": true, "purpose": "The API opens the database", "usedBy": ["P-API"], "owner": "DevOps engineer", "where": "Secret manager of the host", "readers": "API server only", "rotate": "Second user, restart, remove the old user", "environments": {"local": "Local database", "staging": "Staging database", "production": "Production database"}}],
  "notes": {"about": "RoomBook is a website where guests book rooms from small hotels. Guests search by date, pay online and can cancel. Version 1 has no mobile app.", "noAccounts": "Only an example of the format"}
}
```

Any item may also have `file` (a doc or source file), `note` and `links` (a list of other ids). Field extras: `unique`, `ref` (`"table.field"`), `null`, `personal`, `note`.

## What happens inside

The page draws these when the user clicks a part, a call or a threat. Runs that started before 0.5 do not need them.

- **Tables** are also collections, key patterns, search indexes and folders. `store` is `sql`, `document`, `key-value`, `search`, `vector`, `files`, `queue` or `logs`. A field may have its own `fields` (a part inside a document), and a list has `max`. `copyOf` (`"users.name"`) is copied data, with a `note` that says how it changes. Document and key-value also need `reads`: what is read in one go, with its key or index. `indexes`: `"name (fields, in order) for: the question"`. `onDelete` starts with `soft`, `hard`, `anonymize` or `never`, then how long and why, see [data.md](data.md). A `ref` may point into a document: `"users.address.id"`.
- **Parts**: a store has `type` (same words) and `backup`. If two stores have the same type, `holds` lists the tables of each. A program that answers calls has `layers`, in the order of a request, `kind` is `middleware`, `controller`, `service` or `repository`. If one of the last three is not there, `fewerLayers` says why. `runs.on` is `device`, `computer`, `docker`, `compose`, `kubernetes`, `serverless` or `managed`. Docker needs `health`. Kubernetes needs `copies`, `memory`, `cpu`, `health`, `update`. Serverless needs `limits`.
- **Endpoints**: `style` is `rest` (when nothing is written), `graphql`, `rpc`, `websocket`, `event` or `webhook`, see [apis.md](apis.md) for `method`, `path` and the questions of each. `part` answers it. `takes` and `gives` are the DTOs, or `"n/a: reason"`. `through` names the layers that this call uses and what they do for it: `""` means the normal text of the layer, no `through` means all layers. `usedBy` names a part or actor when no button calls it.
- **Screens**: `part` shows it. `actions`: `on` is exactly the text of the button in the prototype, so the page can put a number on it. `sends` says for each field that the call takes which input it comes from: `{"check_in": "Check-in", "room_id": "n/a: the room of this page"}`, with the exact label of the input. `calls`, `then` (what the user sees next), `fails` (what the user sees when it does not work). `"load": true` when the page itself calls it. You do not also need `endpoints` or a second list.
- **Threats**: `steps` of the attack on our own app, with example values and never a real key. `from` and `to` are `attacker`, a part or an actor. `sends` is what is really sent or answered. `stop` is the step where the defence blocks it, and the layer of that part. `without` is what happens if the defence is missing. High threats need all of it.

## Impact: bugs and threats

You write a few short fields. The page draws the picture, the risk map, and how far it reaches (from `covers` and `touches`). So do not draw or describe that yourself.

- `impact`, needed on both: one row for each thing that is hurt. `area` is `money`, `data`, `privacy`, `service` or `trust`. `level` is `high`, `medium` or `low`. `text` is one sentence that a user understands, with numbers if you have them: "37 guests paid one night too little", not "price calculation error".
- Bug: `severity` is `SEV1` to `SEV4`. `affected` says who and how many. If nobody counted, write "Not known yet" and how you will find out. Never guess a number. Add `cause` and `fix` when they are known, and leave them out before that.
- Threat: `likelihood` is `high` (anybody can do it), `medium` or `low` (needs special access or luck).

## Sequences and policies

- `flows`: one for each use case that has a must-have. Who calls whom, in order. `from` and `to` are actors or parts, and two parts must be connected in `parts`. `back: true` is an answer. `paths` are the ways it goes wrong: `id` is the failure id of the use case, `after` the number of the step where it starts, `ends` if nothing follows. `ref` is the screen or endpoint of the arrow. The page draws it. If a use case has no sequence, write `noFlow` with the reason on the use case.
- `policies`: `app` is a page of our own (topic `privacy`, `terms`, `cookies`, `delete`, `support`; status `missing`, `draft`, `ready`), `service` is an official rule page of a service that we use, `rule` is a rule that items must follow (`covers`). Open each link before you write it, and put the date in `checked`. Before launch each app topic is `ready` with its link, or `notes.policies.<topic>` says `n/a: reason`. You write drafts. It is not legal advice, so tell the user to let a professional read them.
- A screen may have `kind`: `web`, `desktop`, `mobile` or `cli`.
- `notes.about` is due with `requirements`, but write it already in the step `problem`. 3 to 5 full sentences in simple words: what the app is and for whom, what people do with it, what matters most, and what we do not build. It is on top of the inbox, and `context` gives it to every agent. Update it when the product changes.
- `notes.noScreens` and `notes.noEndpoints` hold the reason when the product has none.

## No forgotten use cases

Two lists must be complete. Each entry is a use case id, or `n/a: reason`. Never write `n/a` only because nobody thought about it: ask the user.

- `notes.accounts`, due with `usecases`: `create`, `confirm`, `signIn`, `signOut`, `forgot`, `change`, `copy`, `delete`, `block`. An app with no accounts has `notes.noAccounts` with the reason.
- `life` of each table, due with `tables`: `create`, `see`, `change`, `delete`. Example: `"life": {"create": "UC-2", "see": "UC-4", "change": "UC-6", "delete": "n/a: kept for tax"}`. A gap here usually means a missing use case: add it, and `reopen use-cases` if that step was approved.

Also go through each actor and ask: what do they do on the first day, every day, when something is wrong, and on the last day? Deleting an account needs an answer for open orders or bookings, data that the law wants us to keep, copies at other companies, and a way back for some days.

## Rules the engine checks

Always:
- Only the sections above and `notes`. Each section is a list.
- Each item has an `id`, used once in the whole file, and a `title` (endpoints may go without).
- Each link points to an id that exists, and to the right type.
- Requirements: `priority` is `must`, `should` or `later`. `kind` is `function` or `quality`. `check` is filled.
- Actors: `kind` is `person` or `system`.
- Use cases: `actor` is an actor. At least 2 `steps`. `before` and `after`. Each failure has `id`, `if`, `then`, and its id starts with a main step number (`3a`). `whatIf` has all 9 keys, each a failure id or `n/a: reason`.
- Tables: a primary key, no field twice, a `purpose`, each field with `name` and `type`. Money is never float. A `ref` points to a key (pk or unique) of the same type.
- States: `table` is a table. `start` exists. Each move uses real states and has `on` and `who`. Each state can be reached. A state has a way out, or `end: true`, not both.
- Parts: `kind` is `person`, `browser`, `app`, `store`, `job` or `outside`. Each connection has `how`, and `ifDown` unless the part is a person or a browser.
- A web app always has a part of kind `browser` between the person and the app, also when the server makes the pages. It has no `tech`. `keeps` lists what is stored in it: `in` is `cookie`, `local`, `session`, `indexeddb` or `cache`. A phone, desktop or command line app has no browser part: the app itself has `keeps`, and `in` is `keychain`, `settings`, `database` or `files`. Each one has `name`, `what` it is for, `until` when, and `rule` (a cookie must have it). Nothing is stored? `"keeps": "n/a: reason"`. Never a value.
- Parts of kind `app`, `job` or `store` have `tech`: the language, framework or product that the user chose.
- Bugs: `severity`, and `status` `open`, `fixing` or `closed`. A closed bug has a green test that covers it, or `noTest` with the reason.
- Settings: `name` is what the code reads. `secret` is true or false. `purpose` and `usedBy`. A secret also has `owner`, `where`, `readers` and `rotate`. Never a value: something that looks like a real key is refused.
- Endpoints: `method`, `path`, `who`, and `errors` with `code` and `when`.
- Screens: `shows.loading`, `shows.empty`, `shows.error`, or `n/a: reason`.
- Threats: `severity` is `high`, `medium` or `low`. `attack`, `defence`, `touches`.
- What is written in the fields of "What happens inside" fits together: a button calls a call that exists, a call goes through layers of its part, a list in a document has a limit, a copy points to a real field.
- Tests: `status` is `planned`, `red` or `green`. `covers` something. A green test has a `file`.
- Slices: `status` is `todo`, `doing`, `review` or `done`. In a project with one repo in each folder (see build.md), a slice has `"repo": "backend"`, the folder that it changes. A slice without it is one of the project folder; if that is not a git repo, `repo` is needed for `review` and `done`.

When the section is due (its step is approved or in review):
- These are not empty: requirements, actors, use cases, parts, endpoints, screens, threats, tests, slices.
- `tables`: not empty, or `notes.noTables` says why the app stores nothing.
- `settings`: at least one secret, or `notes.noSecrets` says why there is none.
- `usecases`: each actor has a use case. Each `must` function requirement has a use case.
- `states`: a table field that ends in `status` and has `values` has a diagram with the same states. `start` is one state, or a list.
- `endpoints`: each use case has an endpoint, or has `noEndpoint` with the reason.
- `screens`: each use case of a person has a screen. Each call is used by a button (`actions`) or has `usedBy`.
- `tests`: each `must` requirement and each high threat has a green test.


