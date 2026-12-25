# Kinds of calls

Read the part of each `style` that the user chose. REST is the simple choice for most apps. One app may use more than one: REST for the app and webhooks from a payment provider is normal.

Every call has `part` (the program that answers), `takes` and `gives` (the DTOs), `errors`, `who`, and a button, job or system that uses it. DTO: only the fields that the caller may send or see, each with its rule. Never the database row.

## REST

A list has `limit` (with a highest value), a fixed order and `cursor` or `page`. A search is a parameter with a longest length, an index and a limit of requests per person. The app waits 250 to 300 ms after the last key and cancels the older request. A change that costs money or makes something needs a key against double sending. An error has one shape everywhere: code, text for people, field.

## GraphQL

`method` is `QUERY`, `MUTATION` or `SUBSCRIPTION`. `path` is the field.
- `limits`: highest depth, cost and page size, checked before the query runs. If only our own app calls it, allow only the queries that our app knows.
- `batch`: without it, a list of 50 asks the database 51 times. Collect the ids of one request and ask once.
- Who may see what is decided in the service, not in each resolver: one thing can be reached in many ways.
- An answer can have `data` and `errors` together, also with status 200. The screens must handle half an answer.

## RPC

gRPC: `method` is `UNARY`, `SERVER STREAM`, `CLIENT STREAM` or `BIDI STREAM`. tRPC: `QUERY` or `MUTATION`. `path` is `Service/Method`.
- `timeout`: gRPC sets none by itself, so the caller could wait forever. Write the number.
- `retry`: only calls that can run twice without harm.
- The number of a protobuf field never changes and is never used again. Write a removed one as `reserved`.
- Browsers cannot call gRPC directly: that needs a gateway. With tRPC both sides are TypeScript and are released together.

## WebSocket

`method` is `SEND` (from the app) or `RECEIVE` (from the server). `path` is the name of the message.
- `signIn`: check the `Origin` against a list when it opens, because the browser adds the cookies for any page. Check the rights again for each message.
- `lost`: a connection breaks often. Say who sends again, how the same message is not saved twice, and how the app gets what it missed.
- `size`: largest message and how many a minute. A slow reader must not fill the memory of the server: say when it is cut off.
- More than one server: say how a message reaches the people who are connected to another one.
- If only the server talks, server-sent events are simpler. If a minute late is fine, asking again is simpler still.

## Event

`method` is `EVENT`, `path` the channel. `usedBy` is who sends it.
- `twice`: most queues can bring an event twice. Handling it again must change nothing.
- `failed`: after how many tries it goes where, and who gets an alert.
- Saving to the database and sending the event are two things. If one can fail alone, save the event in the same transaction and send it after.

## Webhook

`usedBy` is the sender.
- `proof`: a signature over the raw body, with a time, checked before anything else.
- `twice`: save the number of the message, the second one only answers 200.
- Answer fast and do the work after. The sender stops waiting soon and sends again.
