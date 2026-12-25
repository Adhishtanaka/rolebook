# Kinds of data stores

Read the part of each store that the user chose (`store` of a table, `type` of a part). Always offer one simple choice: one SQL database is enough for most apps. A second store needs a reason that you can say in one sentence, because it is one more thing to run, back up and keep right.

Every collection, key pattern, index or folder is one item in `tables`.

## Which one

| The app mostly | Fits |
|---|---|
| has rows that belong together, money, "must never happen" rules | SQL |
| reads one thing with all its parts, and the parts differ from item to item | Document |
| needs a value by one key, very fast, or data that ends by itself (sessions, limits) | Key-value |
| finds words in text, with typing errors | Search, as a copy of the real data |
| finds things that are alike (text, pictures) | Vector. Ask first if the SQL database can do it |
| keeps pictures, videos, documents | Files, with only the path in the database |

## SQL

Rules go into the database: unique, foreign key, check, not null. Money is whole cents. Two at the same moment: a unique or exclusion rule, not only a check in the code.

## Document

- Start with what is read together, not with the things. Write it in `reads`: the query, and its index.
- Put it inside when it is read together, belongs to one parent and has a small limit. Use its own collection when it grows without an end, is read alone, or many share it.
- **Every list has `max`.** A MongoDB document can have at most 16 MB, and a long list makes each change slow. Keep the last few inside and the rest in their own collection.
- A copy (`copyOf`) makes reading fast. Write in `note` who changes the copy when the original changes, how late it may be, or that it must stay as it was (the price on an old order).
- Rules: MongoDB checks documents with `$jsonSchema` (`validator` when the collection is made, or `collMod` later). With the normal level, old documents are not checked until somebody changes them, so check the old ones with a script.
- One document changes completely or not at all. A change over more documents needs a transaction (MongoDB: replica set or sharded cluster) or steps that can run twice.
- Unique fields need a unique index. No foreign keys: a job or a test must find links that lead nowhere.
- Firestore: the access rules are part of the design, write them with tests. DynamoDB: write all reads first, because the keys are made from them.

## Key-value

Write the key pattern as the title (`session:{token hash}`), what is in it and when it ends. Say what happens when all of it is lost. If that is bad, it is not only a cache and needs a backup.

## Search

Always a copy. Write how a change gets there, how late it may be, and how to build it again. Every query has the filter for what this person may see.

## Vector

Write the model that makes the numbers and its size. Another model means that everything is built again. The filter for what this person may see belongs in the query, not after it.

## Files

Private by default. Links that end after some minutes. Check size and real type on the server. Say who deletes the file when its row is deleted.

## Fast reads: indexes, in every store

An index is a sorted copy of some fields. Reads get fast, each write gets slower and the store gets bigger. So: one index for each question that the app really asks, and none "to be safe".

1. List the questions first: each screen, search, job and foreign key. Write the index with its question in `indexes`: `bookings_barber_day_idx (barber, day, start_min) for: free times of one day`.
2. Order of the fields: first the ones with "equals", then the sort, then the range (from, to, more than). If the range leaves only a few rows, it may come before the sort. An index on (a, b) also answers questions about a alone, so a second index on a is waste. It does not help much for b alone.
3. Measure with real amounts (10,000 rows or more, and one customer with very many). Write the number before and after in the review.
4. Remove an index that nobody uses. An index that ends by itself or holds only a part of the rows is smaller.

**SQL**
- PostgreSQL and SQLite make an index for a primary key and a unique rule, **not** for the column that points to another table. Add it when you join, filter or delete the parent. MySQL (InnoDB) makes it by itself.
- Only a part is asked for ("open orders", "not deleted")? Partial index: `WHERE status = 'open'`. Search without big and small letters: index on `lower(email)`, and ask with `lower(...)` too.
- An index does not help `LIKE '%word%'`, a function around the column, or a column with two values that are both common. Words in text: full text search or trigram (`pg_trgm`, GIN).
- Look at the plan: `EXPLAIN (ANALYZE, BUFFERS)` in PostgreSQL, `EXPLAIN QUERY PLAN` in SQLite. Reading the whole table is fine for a small table, and wrong for a big one that gives back 20 rows. `ANALYZE` really runs the query: never with a change on real data.
- On a big running table: `CREATE INDEX CONCURRENTLY` (PostgreSQL), outside a transaction. If it breaks off, an invalid index stays: drop it and try again.
- Often the index is not the problem: 50 small queries in a loop (ask once), `SELECT *`, `OFFSET 100000` (use a cursor), no limit.

**Document**
- MongoDB: the same order, equals, sort, range. `explain("executionStats")`: `IXSCAN` is good, `COLLSCAN` reads everything. `totalDocsExamined` should be near `nReturned`. If all asked fields are in the index, the document is not even opened.
- A list in a document gets one index entry for each item. An index can hold only one list field. Long lists make it big.
- Firestore: a query with more fields needs a composite index, keep it in `firestore.indexes.json`. Turn off the index of big texts that nobody searches.
- DynamoDB: `Query`, never `Scan` in a screen. Each other question needs its own secondary index with only the fields it shows. The partition key must have many different values: not status, not the day alone, or one part gets all the work. A global index is a moment late.

**Key-value, search, vector**
- Redis: never `KEYS` on a running system, use `SCAN` or a set or sorted set that you keep yourself. Every cached key has an end.
- Search: index only the fields that people search, filter or sort. Vector: make the index after the first big load, and measure how many right answers it misses, not only the time.

**A cache comes last.** First the right index, then fewer queries. A cache needs an answer to: who clears it, and what happens when it is old?

## What stays in the browser or on the device

Write it in `keeps` (references/model.md). The user can read, change and delete all of it, so the server never trusts it.

| Place | Good for | Take care |
|---|---|---|
| Cookie | the sign-in | small, and sent with each request. `HttpOnly`, `Secure`, `SameSite`. Other websites can cause requests: CSRF check for changes |
| `sessionStorage` | a half filled form, the last search | only this tab |
| `localStorage` | a choice, like the language | every script on the page can read it: no sign-in token, no private data |
| IndexedDB | much data, work without a network | it has versions: plan the change. The browser may delete it when space is low |
| Cache of the service worker | files, so the app opens offline | an old version can stay: name it by version and delete the old one |
| Keychain (phone, desktop, command line) | tokens and keys | never in a settings file or a log |
| Settings, files, a database on the device | the work of the user | old versions must still open it. Say where it is and how it is removed |

For each one: what happens on sign out, on a shared computer, with two tabs, and when it is empty? Cookies and other things that are not strictly needed can need consent: ask in the step for policies.

## Deleting: soft, hard, or never

Decide it for each table and write `onDelete`. It starts with one of these words, then how long and why: `"soft: 30 days, then a job removes it"`.

| Word | What happens | Take it when |
|---|---|---|
| `hard` | the row is gone | the normal choice: drafts, sessions, likes, carts, and personal data that somebody wants removed |
| `soft` | `deleted_at` gets the time, the app hides the row | people delete by mistake and need "Undo" or a bin |
| `anonymize` | name, email, phone go away, the rest stays | the row must stay for money or numbers, the person must not |
| `never` | no delete, only a status such as cancelled | money, bookings, logs of who did what |

"Cancelled" or "closed" is a status, not a delete: the row is still shown and counted.

**Soft delete costs something. Use it only with all of these:**
- `deleted_at` as a time, not `is_deleted`: then "after 30 days" is possible. Add `deleted_by` if more people can do it.
- The filter sits in one place: the repository or a view. One forgotten filter shows deleted things. A test deletes a row and looks at every list, search, count, export and API.
- Unique counts only for living rows: `CREATE UNIQUE INDEX ... ON users (lower(email)) WHERE deleted_at IS NULL`. Else the same email can never sign up again. The normal indexes get the same `WHERE`.
- Say what happens with the children. The rule of the foreign key does nothing on a soft delete.
- Undo can fail, because the email or the name is used again now. Say what the user sees.
- A job removes the rows for good after the time, in small parts. Without it, soft delete is keeping everything forever.

**Hard delete:**
- `ON DELETE RESTRICT` is the safe start. `CASCADE` only for things that are a part of the parent (the lines of an order), never for money or logs.
- Ask first and say what is lost: "Delete 3 rooms and 12 pictures". Big deletes run in parts. Files, search and caches must go too: a job that can run twice.

**Personal data:** hiding is not deleting. When a person wants their data removed, use `hard` or `anonymize`, also in copies, search, files and at other companies. Data that a law wants to keep (invoices) stays, and the policy says so. Backups: write after how many days they end, and delete again after a restore.

**In each store:** MongoDB: a partial unique index cannot ask for "field is not there", so keep `deleted: false` in each document and use that. A TTL index on `deleted_at` removes the document some time after the date. DynamoDB: TTL can take days, so the query must also hide what has ended. Key-value: an end time is a hard delete. Files: versions of a bucket keep "deleted" files, give them an end too.

## Queue and Logs

Queue: how long a message stays, and where it goes after too many tries. Logs: how long they are kept, and no personal data.
