---
name: convex-backend
description: LendLoop's Convex conventions. Use when writing or testing anything in convex/ - schema, queries, mutations, HTTP actions, or authorization.
---

# Convex backend

The rules themselves (permissions, loan states, event contract) are in `docs/ARCHITECTURE.md`.

## Authorization

- Every public function starts with `requireUser(ctx)` or `requireAdmin(ctx)`. The public tool list is the only exception.
- The caller comes from `ctx.auth`, never from an argument such as `userId`.
- Load the record, check ownership against it, then write.
- A record the caller may not see gives the same "not found" error as one that does not exist.
- Use `internalQuery`, `internalMutation`, and `internalAction` for everything the browser does not call.

## Functions

- Declare `args` and `returns` validators on every function. `returns` is what stops private fields from leaking.
- Build responses with an explicit mapper such as `toPublicTool`, so a new column stays private until someone adds it.
- Trim strings and limit their length on the server.
- Throw `ConvexError` with a stable `code`. The UI turns codes into text.
- Read through indexes, and paginate lists that grow.
- Keep loan rules in plain functions that take `today` as an argument, so tests need no clock.
- Queries are cached and do not rerun when the date changes. Have the client pass its current day to force a refresh, and compute the real "today" on the server.

## Events

- The mutation that changes a loan also inserts its event and schedules delivery. Both commit or neither does.
- Check the event key through its index before inserting. Convex has no unique constraint, and its transactions make this check safe.
- `fetch` runs only in actions. Scheduled actions run at most once, so the delivery action records each result through a mutation, and that mutation schedules the next attempt.
- A crashed action records nothing. Schedule a timeout check with each attempt to pick up events left in `queued`.

## HTTP actions

- Verify in this order: timestamp, signature over the raw text, JSON, schema.
- Use `crypto.subtle.verify`, which compares in constant time.
- Log event keys and error codes. Keep names, emails, and payloads out of logs.

## Tests

Use `convex-test` with `withIdentity`. Each mutation needs tests for success, no session, the wrong user, and an invalid state. Assert that a refused call changed nothing.
