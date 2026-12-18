# LendLoop

**Borrow what you need. Lend what you don't.**

LendLoop is a neighborhood tool-lending board. Neighbors list tools, request them for a date range, and approve or decline requests. n8n sends the notifications and overdue reminders.

Built for the [Fluence full-stack take-home](https://remotive.com/remote-jobs/software-development/full-stack-developer-2091165).

## Demo

- **Try it:** [lendloop-zeta-six.vercel.app](https://lendloop-zeta-six.vercel.app). Sign up with any email to list tools and ask to borrow the demo neighbors' tools.
- **Watch the notifications:** [2½-minute video](https://drive.google.com/file/d/1DXtQMIQQ1CLFD6724LjvBPclK4wVZycQ/view?usp=sharing), recorded locally. n8n emails each step to Mailpit, sends overdue reminders, and delivers a request made while n8n was down once it is back.

> **Automations are off in the demo.** It runs on Vercel and Convex Cloud without n8n, so no emails go out. Every loan event is still saved in the ledger and waits there as "not sent yet", never as a failure. To see the notifications, watch the video or [run it locally](#run-it-locally).

![The public page: the tagline beside a live shadow board of tools ready to borrow](docs/screenshots/public-page.png)

The board works like a workshop's shadow board: a tool that is in hangs as a solid silhouette, a tool that is out leaves only its painted outline, and an overdue one gets an orange tag.

| | |
| --- | --- |
| ![The signed-in board in the dark theme, with available, on-loan, and overdue tools](docs/screenshots/board-dark.png) | ![Asking to borrow a ladder: days already lent are struck through, and a three-day range is picked](docs/screenshots/ask-to-borrow.png) |
| **The board**, filtered by category in the URL | **Ask to borrow**: lent days are struck through |
| ![Incoming requests with Approve, Decline, and Mark as returned](docs/screenshots/requests.png) | ![The admin page listing every loan, with overdue ones marked](docs/screenshots/admin-loans.png) |
| **Requests**, each with its next action | **Admin**: every loan, listing, and notification |

<img src="docs/screenshots/board-phone.png" alt="The board on a phone, two tools per row" width="260">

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
| n8n claims an event before sending, and Convex checks it is still true | A retry or a second delivery sends nothing, and a request cancelled before delivery is skipped |
| Text from people refuses control characters, direction marks, and invisible spaces | Names cannot be disguised on the board or in emails |
| Docker ports listen on this machine only | Mailpit shows every email, and a fresh n8n lets the first visitor create its owner account |
| Secrets live in Convex environment variables and n8n credentials | The repository, the exported workflows, and the Git history contain none |

## Tests

| Command | What it covers |
| --- | --- |
| `npm run check` | Lint, type check, and unit tests: every Convex function's permissions and refusals (each refusal changes nothing), loan rules, the midnight edge in `COMMUNITY_TIMEZONE`, signatures, claims, delivery retries, and the UI's date and error wording. CI runs it with the build on every pull request. |
| `npm run test:e2e` | Playwright against the running app: a visitor is sent to sign in, then an owner lists a tool, a borrower asks for it, the owner approves and marks it returned, and the borrower sees each step. Then axe checks every page for WCAG 2.1 AA, as a visitor, a neighbor, and an admin, in both themes. |

`npm run test:e2e` needs `npx convex dev` running and Clerk keys in `.env.local` from a development instance. It creates three Clerk test users (`…+clerk_test@example.com`, which never receive email) and signs them in with sign-in tokens, Clerk's supported way past its bot protection.

The n8n workflows were tested by hand against Mailpit: one email per event even when delivered twice, one reminder per loan a day, delivery after n8n was stopped and restarted, and failed sends reported to Convex. [n8n/README.md](n8n/README.md) describes each safeguard.

## What would change in production

- **Hosting:** Vercel for the web app, Convex Cloud, and n8n behind TLS with Postgres and queue mode.
- **Email:** a transactional provider with bounce handling, in place of Mailpit.
- **Secrets:** a secrets manager, with a rotation period during which two secrets are accepted.
- **Observability:** Sentry for errors, plus alerts on failed events and on a missed daily reminder run.
- **Privacy:** a retention period for finished loans, and account deletion that follows Clerk deletions.
- **Abuse:** rate limits on listings and borrow requests.

## Working on this repo

Each task in [docs/TASKS.md](docs/TASKS.md) gets its own branch and pull request. With Claude Code, run `/task 01` to start one. The conventions for UI, Convex, and n8n are in [.claude/skills](.claude/skills).
