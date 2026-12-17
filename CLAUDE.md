# LendLoop

Tool-lending board built as a take-home. Reviewers judge code clarity, security, UX, n8n reliability, and documentation.

- `docs/ARCHITECTURE.md` is the source of truth for permissions, loan states, and the Convex–n8n contract. Read it before changing backend or automation code, and update it in the same branch when a rule changes.
- `docs/TASKS.md` is the plan. Each task has its own branch. Commits go on the task branch and use Conventional Commits.
- Code, comments, commits, and docs are in English. Reply to the user in the language they write in.
- Next.js, Clerk, Convex, and n8n have changed recently. Check the docs for the installed version before using an API from memory.
