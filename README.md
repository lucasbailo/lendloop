# LendLoop

**Borrow what you need. Lend what you don't.**

LendLoop is a neighborhood tool-lending board. Neighbors list tools, request them for a date range, and approve or decline requests. n8n sends the notifications and overdue reminders.

> **Status: planning.** The design is settled and the app is not built yet. Progress is tracked in [docs/TASKS.md](docs/TASKS.md). Setup steps below describe the target and are verified in task 10.

Built for the [Fluence full-stack take-home](https://remotive.com/remote-jobs/software-development/full-stack-developer-2091165).

## What it does

| Who | Can |
| --- | --- |
| Visitor | See the name and category of available tools, and sign in |
| User | List tools, request to borrow, decide on requests for their own tools, mark their loaned tools as returned |
| Admin | Everything a user can, plus remove any listing, view all loans, and mark a lender as a Trusted Lender |

## Stack

| Layer | Choice |
| --- | --- |
| Web | Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui |
| Auth | Clerk |
| Data and backend logic | Convex |
| Automation | n8n, self-hosted with Docker |
| Local email | Mailpit, which catches every email in a local inbox |
| Tests | Vitest, convex-test, Playwright |

## Architecture

```mermaid
flowchart LR
  B[Browser] -->|session| C[Clerk]
  B -->|queries and mutations + JWT| X[Convex]
  X -->|signed event| N[n8n]
  N -->|signed claim and result| X
  N -->|email| M[Mailpit]
```

- **Authorization lives in Convex.** The UI hides actions a user cannot take, but every function checks for itself.
- **Every automation goes through a ledger.** A borrow request and its notification event are saved in one transaction, so an n8n outage delays a notification and never loses it.
- **n8n claims an event before sending it.** A retry finds the claim and stops, so it does not send a second email.

Permissions, loan states, and the Convex–n8n contract are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Run it locally

You need Node.js 22 or later, Docker, and a free Clerk account.

1. Install the dependencies and create the env files. In `.env.docker`, set `N8N_ENCRYPTION_KEY` to a random value; the file says how to make one.

   ```bash
   npm install
   cp .env.example .env.local
   cp .env.docker.example .env.docker
   ```

2. In Clerk, create an application and copy its keys into `.env.local`. Then:
   - Turn on the [Convex integration](https://dashboard.clerk.com/apps/setup/convex) and copy the Frontend API URL. It is `CLERK_JWT_ISSUER_DOMAIN` below.
   - Under **Sessions > Customize session token**, add the claims LendLoop reads:

     ```json
     { "name": "{{user.full_name}}", "email": "{{user.primary_email_address}}" }
     ```
3. Start Convex and choose a **local** deployment. n8n runs on your machine, so a cloud deployment could not reach it without a tunnel.

   ```bash
   npx convex dev
   ```

4. In a second terminal, set the two Convex variables that come from you:

   ```bash
   npx convex env set CLERK_JWT_ISSUER_DOMAIN https://your-app.clerk.accounts.dev
   npx convex env set COMMUNITY_TIMEZONE America/Sao_Paulo
   ```

5. Start n8n and Mailpit.

   ```bash
   docker compose --env-file .env.docker up -d
   ```

6. Connect n8n to Convex. This creates both HMAC secrets, sets them in Convex and in n8n credentials, and imports and publishes the workflows. [n8n/README.md](n8n/README.md) explains each piece.

   ```bash
   npm run n8n:setup
   ```

7. Start the app.

   ```bash
   npm run dev
   ```

8. Sign in once, then make yourself an admin.

   ```bash
   npx convex run users:promoteToAdmin '{"email": "you@example.com"}'
   ```

9. Optionally, fill the board with demo neighbors, tools, and loans. Running it again changes nothing.

   ```bash
   npx convex run seed:demo
   ```

   To try every request state on your own account (requests to answer, a loan in progress, an overdue tool you borrowed), run this after signing in:

   ```bash
   npx convex run seed:forUser '{"email": "you@example.com"}'
   ```

| Service | URL |
| --- | --- |
| App | http://localhost:3000 |
| n8n | http://localhost:5678 |
| Mailpit inbox | http://localhost:8025 |

## Environment variables

| Variable | Where it is set | Secret | Purpose |
| --- | --- | --- | --- |
| `CONVEX_DEPLOYMENT` | `.env.local` | No | Selects the Convex deployment, written by `convex dev` |
| `NEXT_PUBLIC_CONVEX_SITE_URL` | `.env.local` | No | Convex HTTP endpoints URL, written by `convex dev` |
| `NEXT_PUBLIC_CONVEX_URL` | `.env.local` | No | Convex client URL, written by `convex dev` |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | `.env.local` | No | Clerk browser key |
| `CLERK_SECRET_KEY` | `.env.local` | Yes | Clerk server key |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL`, `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | `.env.local` | No | LendLoop's own sign-in and sign-up pages, `/sign-in` and `/sign-up` |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL`, `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | `.env.local` | No | Where people land after signing in from the header, `/board` |
| `CLERK_JWT_ISSUER_DOMAIN` | Convex | No | Lets Convex verify Clerk tokens |
| `N8N_WEBHOOK_URL` | Convex, by `npm run n8n:setup` | No | Where Convex sends events. Unset, delivery is off and events wait in the ledger |
| `CONVEX_TO_N8N_SECRET` | Convex and an n8n credential, by `npm run n8n:setup` | Yes | Signs events sent to n8n |
| `N8N_TO_CONVEX_SECRET` | Convex and an n8n credential, by `npm run n8n:setup` | Yes | Signs calls back to Convex |
| `COMMUNITY_TIMEZONE` | Convex | No | Decides when "today" starts and a loan becomes overdue |
| `N8N_ENCRYPTION_KEY` | `.env.docker` | Yes | Encrypts credentials stored by n8n |

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| Signed in, but signed-in pages send you back to a blank sign-in page, and the dev server logs `JWT cannot be used prior to not before date claim (nbf)` | Your computer's clock is behind, so the server rejects fresh Clerk tokens. Turn on automatic time sync and sync now, then reload. |
| "We couldn't open your account" with a message about a missing email | The Clerk session token has no `email` claim. Add the claims from step 2 of "Run it locally", then sign out and back in. |
| No emails arrive in Mailpit | Check that n8n is up at http://localhost:5678 and that `npm run n8n:setup` ran. Events wait and retry for about 3 hours, so they still arrive once n8n is back. On Windows, Docker Desktop also needs CPU virtualization turned on in the BIOS and a few GB free on the drive that holds its data. |

## Security and data minimization

| Decision | Why |
| --- | --- |
| Role and ownership checks run in Convex | Calling the API directly gives no more access than the UI does |
| The public query returns only name and category | Visitors never receive owner details, even in the network response |
| Emails are never returned to another user | Neighbors see each other's display name only |
| n8n receives the recipient, tool name, and dates | It does not need the other person's email, the description, or the role |
| Each direction has its own HMAC secret and a 5-minute timestamp window | One leaked secret does not open both directions, and old requests cannot be replayed |
| n8n deletes old execution data | Execution logs contain email addresses |

## What would change in production

- **Hosting:** Vercel for the web app, Convex Cloud, and n8n behind TLS with Postgres and queue mode.
- **Email:** a transactional provider with bounce handling, in place of Mailpit.
- **Secrets:** a secrets manager, with a rotation period during which two secrets are accepted.
- **Observability:** Sentry for errors, plus alerts on failed events and on a missed daily reminder run.
- **Privacy:** a retention period for finished loans, and account deletion that follows Clerk deletions.
- **Abuse:** rate limits on listings and borrow requests.

## Working on this repo

Each task in [docs/TASKS.md](docs/TASKS.md) gets its own branch and pull request. With Claude Code, run `/task 01` to start one. The conventions for UI, Convex, and n8n are in [.claude/skills](.claude/skills).
