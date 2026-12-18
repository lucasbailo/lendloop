# Tasks

One task, one branch, one pull request into `main`. Work in order unless "Needs" says otherwise. A task is done when every box is checked and `npm run check` passes (from task 01 on).

| # | Task | Branch | Needs | Status |
| --- | --- | --- | --- | --- |
| 01 | Project foundation | `chore/01-foundation` | – | In progress |
| 02 | Design system | `feat/02-design-system` | 01 | To do |
| 03 | Auth and users | `feat/03-auth` | 01 | To do |
| 04 | Tools backend | `feat/04-tools-backend` | 03 | To do |
| 05 | Public page and tool board | `feat/05-tool-board` | 02, 04 | To do |
| 06 | Loans backend | `feat/06-loans-backend` | 04 | To do |
| 07 | Loans UI | `feat/07-loans-ui` | 05, 06 | To do |
| 08 | n8n integration | `feat/08-n8n` | 06 | To do |
| 09 | Admin and automation activity | `feat/09-admin` | 07, 08 | To do |
| 10 | Final quality and delivery | `chore/10-delivery` | 01–09 | To do |
| 11 | Public demo (optional) | `chore/11-demo` | 10 | To do |

## 01 Project foundation

- [x] Node 22 or later is in use and pinned in `.nvmrc` and `engines`
- [x] Next.js App Router app runs with strict TypeScript, Tailwind, and ESLint
- [x] Convex runs as a local deployment
- [x] `npm run check` runs lint, type check, and unit tests
- [ ] GitHub Actions runs `npm run check` and the build on every pull request
- [x] `.env.example` lists every variable in the README for `.env.local`, with no real values

## 02 Design system

Use the `lendloop-ui` skill.

- [ ] Color, type, spacing, and radius tokens work in light and dark themes
- [ ] shadcn/ui components use those tokens
- [ ] One silhouette exists per category, in hung and outline versions
- [ ] `ToolCard`, `StatusBadge`, `EmptyState`, and loading skeletons exist
- [ ] A development-only `/styleguide` page shows every component and state
- [ ] Screenshots at 390px and 1280px have been reviewed in both themes

## 03 Auth and users

- [ ] Clerk sign-in, sign-up, and sign-out work
- [ ] Convex verifies Clerk tokens
- [ ] First sign-in creates one `users` row, even when called twice
- [ ] `requireUser` and `requireAdmin` helpers exist and are tested
- [ ] Signed-in routes redirect visitors to sign-in
- [ ] An internal mutation promotes the first admin

## 04 Tools backend

- [ ] Create, edit, and remove follow the permission table
- [ ] The public query returns only name and category, and a test asserts the exact keys
- [ ] The signed-in query returns availability and filters by category
- [ ] Every "No" and "Own" in the permission table for tools has a test that expects a refusal
- [ ] A seed command creates believable demo data

## 05 Public page and tool board

- [ ] Public page has the name, the tagline, the live tool list, and "Sign in to lend or borrow"
- [ ] The board shows every tool with its status and filters by category, with the filter in the URL
- [ ] "My listings" lets owners create, edit, and remove tools
- [ ] Empty, loading, error, and no-results states are designed
- [ ] All of it works by keyboard and at 390px

## 06 Loans backend

- [ ] Request, cancel, approve, decline, and return follow the state diagram
- [ ] Every invalid transition has a test that expects a refusal
- [ ] Overlap, overdue, and automatic decline rules are tested
- [ ] Two approvals of overlapping requests cannot both succeed
- [ ] Date tests cover the edge of midnight in `COMMUNITY_TIMEZONE`
- [ ] Each status change saves its event in the same transaction

## 07 Loans UI

- [ ] The date picker blocks dates that are already taken
- [ ] "My requests" and "Incoming requests" show status and the next possible action
- [ ] Declining, cancelling, and returning ask for confirmation
- [ ] A refusal from the server is explained in plain words
- [ ] Overdue loans stand out without relying on color alone

## 08 n8n integration

Use the `n8n-automation` skill.

- [ ] `docker-compose.yml` runs n8n and Mailpit on pinned versions
- [ ] Signing and verifying work in both directions, and tests reject a bad signature, a changed body, and an old timestamp
- [ ] The four HTTP endpoints follow the contract
- [ ] `request-notification.json` sends an email for each loan event
- [ ] `overdue-reminders.json` runs daily and can be run by hand
- [ ] `error-handler.json` reports failed runs to Convex
- [ ] Sending the same event twice produces one email
- [ ] Running the reminder workflow twice in a day produces one reminder per loan
- [ ] With n8n stopped, a borrow request still succeeds and its email arrives after n8n restarts within the retry period
- [ ] Exported JSON has no secrets, and `n8n/README.md` explains import and credentials

## 09 Admin and automation activity

- [ ] Admin page lists all loans and can remove any listing
- [ ] Admins can set and unset Trusted Lender, and the badge appears on that lender's tools
- [ ] Failed events and workflow errors are visible, and a failed event can be retried
- [ ] Each loan shows its recent automation activity
- [ ] A user who opens an admin URL or calls an admin function is refused

## 10 Final quality and delivery

- [ ] Playwright covers sign-in, listing, requesting, approving, and returning with two users
- [ ] Automated accessibility checks pass on every page
- [ ] Security review is done and its findings are resolved
- [ ] The README setup works from a fresh clone, with no step from memory
- [ ] README has screenshots, and its status note is removed
- [ ] The Git history and the exported workflows contain no secrets

## 11 Public demo (optional)

The challenge does not ask for a deployment. This lets reviewers see the app without any setup.

- [ ] The app runs on Vercel with a Convex Cloud deployment, a Clerk development instance, and demo data
- [ ] Event delivery can be turned off by configuration, so the demo without n8n records no false failures
- [ ] A 2 to 3 minute video shows the notifications and reminders running locally
- [ ] README links the demo and the video, and says that automations are off in the demo
