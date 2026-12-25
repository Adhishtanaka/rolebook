## Step 3 Data modelling

### Before AI
A senior developer drew tables on a whiteboard. Mistakes were expensive because data lives longer than code.

### With AI
AI proposes tables from your use cases and explains the trade-offs. Then you **run** the design against a real local database, with bad data, to see if it protects you.

**Limited public information.** These are AWS products for customers. I found no clear public report of how a big company's own teams design relational tables with AI.

### Example: room booking app

**Example prompt**

```
Read docs/requirements.md and docs/use-cases.md.
Design PostgreSQL tables for rooms and bookings.

Rules:
- The DATABASE must stop two active bookings for the same
  room on the same night. App code alone is not enough.
- Check-out day is free for the next guest.
- A cancelled booking must not block the room.

Give me: the SQL, the 5 most common queries, an index for
each query if needed, and 6 INSERT statements that should
FAIL, so I can test the rules.
```

A good answer looks like this. I ran it on PostgreSQL: the overlapping booking was rejected, and same-day check-out and check-in was accepted.

**Example**

```
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE bookings (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room_id    bigint NOT NULL REFERENCES rooms(id),
  check_in   date   NOT NULL,
  check_out  date   NOT NULL,
  status     text   NOT NULL
             CHECK (status IN ('held','confirmed','cancelled')),
  total      numeric(10,2) NOT NULL,
  CHECK (check_out > check_in),
  EXCLUDE USING gist (
    room_id WITH =,
    daterange(check_in, check_out, '[)') WITH &&
  ) WHERE (status IN ('held','confirmed'))
);
```

#### A human must check
- Run the INSERT statements that should fail. Do they really fail?
- Is money stored as an exact type (numeric or whole cents), never as float?
- Which columns are personal data? How long do you keep them?
- Who can delete a booking, and is there a history?

### What goes wrong, and how to prevent it

| What goes wrong | How to prevent it |
|---|---|
| AI checks for free rooms in app code only. Two guests can then book at the same moment. | Put the rule in the database, as above. Test with two requests at the same time. |
| Too many tables “for the future”. | Remove every table that no current use case needs. |
| AI uses a column that does not exist in your real schema. | Give it the real schema file, not a description from memory. |

### Checklist
- Important rules live in the database
- Bad data tested and rejected
- Common queries checked
- Personal data marked

The full step without AI, with real code
