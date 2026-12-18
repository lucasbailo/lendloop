# Architecture

The rules the code must follow. If the code needs to differ, change this file in the same pull request.

## Data

| Table | Holds |
| --- | --- |
| `users` | Clerk token identifier, display name, email, `role` (`user` or `admin`), `trustedLender` |
| `tools` | Owner, name, category, condition, description, `removedAt` |
| `loans` | Tool, owner, borrower, start and end date, status. A borrow request is a loan in `pending` |
| `automationEvents` | The ledger: unique key, type, loan, status, attempts, last error, timestamps |
| `workflowErrors` | Failed n8n runs: workflow, node, execution id, message. No payloads |

- A user row is created from the Clerk identity on first sign-in, by `users.store`. Calling it again creates nothing new; it updates the name and email if they changed in Clerk. Its role is always `user`.
- The Clerk session token must carry `email` and `name` claims. Without `email`, `users.store` refuses with `MISSING_CLAIM`. Without `name`, the display name falls back to the part of the email before "@".
- The first admin is promoted with an internal mutation, run from the Convex CLI or dashboard: `npx convex run users:promoteToAdmin '{"email": "you@example.com"}'`.
- Dates are `YYYY-MM-DD` strings. "Today" is computed on the server in `COMMUNITY_TIMEZONE`.
- Removing a tool sets `removedAt`, so loan history survives.
- A tool's category is one of `power_tools`, `hand_tools`, `garden`, `ladders`, `cleaning`, `camping`, `party_kitchen`, or `other`, and each category has a silhouette. Its condition is one of `like_new`, `good`, `fair`, or `worn`. Both lists and their labels live in `convex/lib/catalog.ts`, which the UI imports too.
- A tool's name is 1 to 60 characters and its description at most 500, after trimming. Neither may contain control characters, direction marks, or invisible spaces; only the description may contain line breaks. Display names from Clerk have those characters removed. The server enforces all of it (`convex/lib/text.ts`).

## Permissions

| Action | Visitor | User | Admin |
| --- | --- | --- | --- |
| See available tools (name, category) | Yes | Yes | Yes |
| See all tools with details | No | Yes | Yes |
| Create a tool | No | Yes | Yes |
| Edit a tool | No | Own | Own |
| Remove a tool | No | Own | Any |
| Request to borrow | No | Others' tools | Others' tools |
| Cancel a pending request | No | Own | Own |
| Approve, decline, mark returned | No | On own tools | On own tools |
| View loans | No | As owner or borrower | All |
| Set Trusted Lender | No | No | Yes |
| See automation failures | No | No | Yes |

Every public function except the public tool list starts with `requireUser` or `requireAdmin` (`convex/lib/auth.ts`). Two more read the identity themselves, because they run before the user row exists: `users.store` creates it, and `users.me` returns the caller's own row or null. Refusals are `ConvexError`s with a stable `code` from `convex/lib/errors.ts`, which the UI turns into plain words in `src/lib/errors.ts`:

| Code | Meaning |
| --- | --- |
| `UNAUTHENTICATED` | No valid session |
| `USER_NOT_STORED` | Signed in, but `users.store` has not run yet |
| `MISSING_CLAIM` | The session token lacks a claim LendLoop needs |
| `FORBIDDEN` | Signed in, but not allowed |
| `NOT_FOUND` | Missing, or hidden from this caller |
| `INVALID_INPUT` | An argument broke a rule; `field` names it |
| `INVALID_STATE` | The loan is not in the status the action needs, usually because someone acted first |
| `DATES_UNAVAILABLE` | The dates overlap an approved loan of the same tool |
| `TOOL_OVERDUE` | The tool has an overdue loan, so no new loan can be approved |
| `REQUEST_EXPIRED` | The request's start date has passed |

## Loan states

```mermaid
stateDiagram-v2
  [*] --> pending: borrower requests
  pending --> approved: owner approves
  pending --> declined: owner declines
  pending --> cancelled: borrower cancels
  approved --> returned: owner marks returned
```

- **Overdue is computed, never stored:** the loan is `approved` and its end date is before today.
- A request needs `today <= start <= end` and covers at most 30 days. It fails if its dates overlap an approved loan of the same tool, because it could never be approved.
- Approval fails if the dates overlap another approved loan of the same tool, if that tool has an overdue loan, or if the request's start date has passed.
- Only the borrower cancels, and only the owner approves, declines, or marks returned. Admins follow the same rule for loans that are not theirs. Anyone outside the loan gets `NOT_FOUND`.
- The rules are plain functions in `convex/lib/loanRules.ts`, and the transitions are in its `TRANSITIONS` table.
- Approving a request declines pending requests that overlap it, in the same transaction. Each one produces its own event.
- Removing a tool declines its pending requests. An approved loan continues until it is returned.
- A tool is **available** when it is not removed, no approved loan covers today, and it has no overdue loan. `toolStatus` in `convex/lib/availability.ts` applies this rule; a pending request does not change it.
- Queries that depend on today take the client's day as an argument only so their cached result refreshes when the date changes. The rules always use the server's today.

## Convex and n8n

### Signature

Both directions sign the same way, each with its own secret.

| Header | Value |
| --- | --- |
| `X-LendLoop-Timestamp` | Unix time in seconds |
| `X-LendLoop-Signature` | Hex HMAC-SHA256 of `timestamp + "." + METHOD + "." + path + "." + rawBody` |

The receiver checks the signature against the raw body, before parsing it, and rejects timestamps more than 5 minutes off. A failed check returns 401 with no detail. For the n8n webhook, `path` is the production path, `/webhook/<name>`.

### Event payload

```json
{
  "eventKey": "loan:<loanId>:approved",
  "type": "loan.approved",
  "recipient": { "name": "Ana", "email": "ana@example.com" },
  "toolName": "Cordless drill",
  "startDate": "2026-01-10",
  "endDate": "2026-01-12"
}
```

| Type | Recipient | Key |
| --- | --- | --- |
| `loan.requested`, `loan.cancelled` | Owner | `loan:<id>:<status>` |
| `loan.approved`, `loan.declined`, `loan.returned` | Borrower | `loan:<id>:<status>` |
| `loan.overdue` | Borrower | `loan:<id>:overdue:<YYYY-MM-DD>` |

### HTTP endpoints

| Endpoint | Does |
| --- | --- |
| `GET /n8n/overdue` | Returns overdue loans with no completed reminder today, as event payloads |
| `POST /n8n/events/claim` | Creates the event if it is missing and claims it. Returns `{ claimed, claimId }` |
| `POST /n8n/events/complete` | Records `sent` or `failed` for a `claimId`. Repeating it changes nothing |
| `POST /n8n/errors` | Records a failed workflow run, once per execution id |

### Event status

`queued` → `claimed` → `sent` or `failed`, or `skipped`

- **Convex to n8n:** the mutation saves the event (`recordLoanEvent` in `convex/lib/events.ts`) and schedules delivery. Failed deliveries retry 5 times with growing delays, then become `failed`. The ledger row holds no names or emails; the payload is built when the event is delivered.
- **n8n:** verify, claim, send, complete. It sends only when `claimed` is true.
- A `failed` event can be claimed again.
- A claim older than 15 minutes can be taken over, so a crash does not block the event forever. Every 10 minutes, `requeueStaleClaims` (`convex/crons.ts`) puts such events back in the queue, and admins can also send them again.
- An email must still be true when it goes out. When n8n claims an event, Convex checks that the loan is still in the status the event reports, and that a reminder is for today and its loan is still overdue. Otherwise the event becomes `skipped`, and nothing is sent: a request cancelled before delivery produces only the cancellation email.
- Each delivery attempt schedules a timeout check 60 seconds behind it. An attempt with no recorded result by then counts as failed, so a crashed action still leads to a retry. The retries wait 30 seconds, 2 minutes, 10 minutes, 30 minutes, and 2 hours.
- With `N8N_WEBHOOK_URL` unset, delivery is off: events wait in the ledger as `queued`, and nothing is recorded as failed.
- **Known limit:** a crash between sending and completing can cause one duplicate email after that takeover. Closing that gap needs an email provider that accepts idempotency keys.
- Failed events and workflow errors appear on the admin page (`convex/admin.ts`), with queued events that nothing is delivering, such as those saved while delivery was off. An admin can send any of them again: `retryEvent` gives it a fresh set of attempts, and the claim still allows one email. An event that is `sent` or `claimed` cannot be retried.
- Each loan's people and admins see its recent activity, such as "Reminder sent 2 days ago": the event's type, status, and time only, never its payload or error text.
- Admins see display names, like everyone else. No admin function returns an email.
