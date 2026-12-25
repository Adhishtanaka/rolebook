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

Rules go into the database: unique, foreign key, check, not null. Money is whole cents. An index for each query that a screen needs, and no others. Two at the same moment: a unique or exclusion rule, not only a check in the code.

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

## Queue and Logs

Queue: how long a message stays, and where it goes after too many tries. Logs: how long they are kept, and no personal data.
