---
name: lendloop-ui
description: LendLoop's visual design system. Use when building or changing any page, component, style, illustration, or interface text.
---

# LendLoop UI

## The idea: a shadow board

Workshops paint each tool's outline on the wall, so a missing tool is obvious at a glance. LendLoop's board works the same way:

- **Available:** the tool hangs on the board as a solid silhouette.
- **On loan:** only its painted outline remains, with the return date.
- **Overdue:** the outline stays, with an orange tag.

This is the one expressive element. Everything around it stays quiet, so forms, tables, and dialogs are plain and fast.

## Tokens

Define these as CSS variables and map the shadcn/ui variables to them. Components use tokens only.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `ground` | `#ffffff` | `#111815` | Page |
| `surface` | `#f1f4f2` | `#1a2420` | Panels, inputs |
| `ink` | `#15201b` | `#e8efeb` | Text |
| `muted` | `#55645c` | `#9db0a6` | Secondary text |
| `line` | `#d5ddd8` | `#2c3a33` | Borders |
| `board` | `#24574a` | `#1b4439` | Shadow board, primary buttons |
| `on-board` | `#f4faf7` | `#f4faf7` | Silhouettes and text on the board |
| `tag` | `#ff7a1a` | `#ff8b38` | Overdue, and the one main action on the public page |
| `on-tag` | `#15201b` | `#15201b` | Text on orange |
| `danger` | `#b3261e` | `#ff9a92` | Destructive actions and errors |
| `focus` | `#1d6b56` | `#7cc4a8` | Focus ring on the page |
| `focus-on-board` | `#ffd23f` | `#ffd23f` | Focus ring on the board |

- **In code:** tokens live in `src/app/globals.css` as `--ll-*` variables, because shadcn/ui already uses `--muted` for a background. Use the Tailwind names: `bg-ground`, `bg-surface`, `text-ink`, `text-muted-foreground`, `border-line`, `bg-board`, `text-on-board`, `bg-tag`, `text-on-tag`, `text-danger`. The `pegboard` utility draws the board.
- **Theme:** follows the system until the user picks one with `ThemeToggle`. `data-theme="light"` or `"dark"` on any element forces that theme inside it.
- **Building blocks:** `Board`, `ToolCard`, `ToolSilhouette`, `StatusBadge`, `EmptyState`, and the skeletons in `src/components/`. `/styleguide` shows them all in development.

- **Type:** Barlow Semi Condensed 600 for headings and tool names, Barlow 400 and 500 for the rest, loaded with `next/font`. Body is 16px, the minimum is 13px, and dates use tabular figures.
- **Radius:** 6px for controls and 10px for panels. Board tiles are square.
- **Depth:** borders separate things. Only menus and dialogs have a shadow.

## Layout

- The board is a full-width `board` field with a faint grid of peg holes. Tools sit directly on it, two per row at 390px and up to five at 1280px.
- On the public page, the board with live tools is the hero. The tagline and sign-in button sit beside it on desktop and above it on mobile.
- Request lists are rows: tool, person, dates, status, action. On mobile each row stacks, with the action full width.
- Use a side sheet for creating and editing, and a dialog only for confirmation.

## Silhouettes

- One SVG per category, in a shared 96px box with one visual weight, recognizable at 48px.
- One path serves both states: filled when available, a 2px dashed stroke when on loan.
- Decorative for screen readers. The status is always written as text too.

## Motion

When a tool's status changes, its silhouette lifts off or settles on the board in about 200ms. Other transitions are simple fades. With `prefers-reduced-motion`, changes are instant.

## Words

- Use neighborly, plain words in sentence case: "Ask to borrow", "Mark as returned", "Nobody has listed camping gear yet".
- A button and its result share a verb: "Approve" leads to "Approved".
- Errors say what happened and what to do: "Those dates were just taken. Pick another range."
- Show dates as "Jan 10 – 12" and add relative time where it helps: "2 days overdue".

## Done when

Check each one in a browser:

- Loading, empty, error, and long-content states are designed. Try a 60-character tool name.
- Both themes work at 390px and 1280px with no sideways scroll.
- Text contrast is at least 4.5:1, touch targets are at least 44px, and focus is visible.
- The whole flow works by keyboard.
- Pending actions disable their button and show progress.
