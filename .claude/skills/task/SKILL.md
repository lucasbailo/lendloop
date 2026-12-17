---
name: task
description: Start or resume a task from docs/TASKS.md on its own branch. Usage - /task 01
disable-model-invocation: true
argument-hint: <task number>
---

Work on task $ARGUMENTS from `docs/TASKS.md`.

1. **Check the start.** Read the task and the parts of `docs/ARCHITECTURE.md` it touches. Every task under "Needs" must be merged into `main`, and the working tree must be clean. If either is false, stop and tell the user.
2. **Branch.** Switch to the branch in the table, creating it from an up-to-date `main` if it does not exist. Set the status to "In progress".
3. **Build.** Take the checkboxes in order, with one commit per coherent change. Backend rules get their refusal test first. Check a box only after seeing it work: a passing test, a screenshot, or a command's output.
4. **Verify.** `npm run check` passes, and UI changes have been viewed in a browser at 390px and 1280px.
5. **Review.** Read the full diff against `main` and fix what you find. Every checkbox must be backed by evidence you can name.
6. **Hand over.** Set the status to "Done" and commit. Report what was built, the evidence, and anything left open. Ask before pushing, opening a pull request, or merging.
