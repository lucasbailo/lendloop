# LendLoop

Tool-lending board built as a take-home. Reviewers judge code clarity, security, UX, n8n reliability, and documentation.

- `docs/ARCHITECTURE.md` is the source of truth for permissions, loan states, and the Convex–n8n contract. Read it before changing backend or automation code, and update it in the same branch when a rule changes.
- `docs/TASKS.md` is the plan. Each task has its own branch. Commits go on the task branch and use Conventional Commits.
- Code, comments, commits, and docs are in English. Reply to the user in the language they write in.
- Next.js, Clerk, Convex, and n8n have changed recently. Check the docs for the installed version before using an API from memory.

<!-- BEGIN:convex-agent-rules -->

## This is NOT the Convex you know

<!-- prettier-ignore -->
This version of Convex may differ from your training data: APIs, conventions and
recommended components may all have changed. Before writing any Convex code,
read `node_modules/convex/docs/what-to-use-when.md` first, then the relevant
guide in `node_modules/convex/docs/`. They match the installed version.

<!-- prettier-ignore -->
If your user has no Convex account, `npx convex dev` runs a backend on this
machine only. To put the app online without an account, follow
`node_modules/convex/docs/auth.md`.

`npx convex dev` adds this block back if it's removed, so commit it with your
work.

<!-- To turn this off, run npx convex ai-files disable. -->
<!-- END:convex-agent-rules -->
