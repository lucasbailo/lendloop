import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PlusIcon, RefreshCwIcon } from "lucide-react";
import { Board, EmptyBoard } from "@/components/board";
import { EmptyState } from "@/components/empty-state";
import { BoardSkeleton, ListSkeleton } from "@/components/skeletons";
import { StatusBadge, type Status } from "@/components/status-badge";
import { ThemeToggle } from "@/components/theme-toggle";
import { ToolCard } from "@/components/tool-card";
import { ToolSilhouette } from "@/components/tool-silhouette";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORIES } from "@/lib/categories";
import { CategorySelectDemo, MotionDemo, OverlayDemos, PendingDemo } from "./demos";

export const metadata: Metadata = {
  title: "Styleguide · LendLoop",
  robots: { index: false },
};

const TODAY = "2026-01-14";

const TOKENS = [
  ["ground", "bg-ground", "Page"],
  ["surface", "bg-surface", "Panels, inputs"],
  ["ink", "bg-ink", "Text"],
  ["muted", "bg-muted-foreground", "Secondary text"],
  ["line", "bg-line", "Borders"],
  ["board", "bg-board", "Shadow board, primary buttons"],
  ["on-board", "bg-on-board", "Silhouettes and text on the board"],
  ["tag", "bg-tag", "Overdue, the public page's main action"],
  ["danger", "bg-danger", "Destructive actions and errors"],
] as const;

const STATUSES: Status[] = [
  "available",
  "on_loan",
  "overdue",
  "pending",
  "approved",
  "declined",
  "cancelled",
  "returned",
];

const LONG_NAME = "Heavy-duty 20V cordless hammer drill with two spare batteries";

/** Development only: every component and state, for review in both themes. */
export default function StyleguidePage() {
  if (process.env.NODE_ENV !== "development") notFound();

  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-10 border-b border-line bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <p className="font-heading text-xl font-semibold">LendLoop styleguide</p>
          <ThemeToggle />
        </div>
      </header>

      <main className="flex flex-col gap-16 pb-24">
        <Section title="Color tokens">
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TOKENS.map(([name, swatch, use]) => (
              <li key={name} className="flex items-center gap-3 rounded-xl border border-line p-3">
                <span className={`size-12 shrink-0 rounded-md border border-line ${swatch}`} />
                <span className="min-w-0">
                  <span className="block font-medium">{name}</span>
                  <span className="block text-sm text-muted-foreground">{use}</span>
                </span>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Type">
          <div className="flex flex-col gap-3">
            <h1 className="text-4xl sm:text-5xl">Borrow what you need.</h1>
            <h2 className="text-2xl">Incoming requests</h2>
            <h3 className="text-lg">Cordless drill</h3>
            <p className="max-w-prose">
              Body text is Barlow at 16px. Neighbors see each other&apos;s display name only,
              never an email address.
            </p>
            <p className="text-sm text-muted-foreground">Secondary text at 14px.</p>
            <p className="text-[13px] text-muted-foreground">The smallest text is 13px.</p>
            <p className="tabular-nums">Jan 10 – 12 · Jan 30 – Feb 2 · 2 days overdue</p>
          </div>
        </Section>

        <Section title="Buttons">
          <div className="flex flex-wrap items-center gap-3">
            <Button>Ask to borrow</Button>
            <Button variant="tag">Sign in to lend or borrow</Button>
            <Button variant="outline">Edit listing</Button>
            <Button variant="secondary">Cancel</Button>
            <Button variant="ghost">Not now</Button>
            <Button variant="destructive">Decline</Button>
            <Button variant="link">View all loans</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm">Small</Button>
            <Button>Default</Button>
            <Button size="lg">Large</Button>
            <Button size="icon" aria-label="Add a tool">
              <PlusIcon aria-hidden />
            </Button>
            <Button disabled>Disabled</Button>
            <PendingDemo />
          </div>
        </Section>

        <Section title="Form controls">
          <form className="grid max-w-md gap-5" action="#">
            <div className="grid gap-2">
              <Label htmlFor="sg-name">Tool name</Label>
              <Input id="sg-name" placeholder="Cordless drill" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sg-category">Category</Label>
              <CategorySelectDemo id="sg-category" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sg-description">Description</Label>
              <Textarea id="sg-description" placeholder="Comes with two batteries and a charger." />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sg-invalid">Condition</Label>
              <Input id="sg-invalid" aria-invalid aria-describedby="sg-invalid-error" defaultValue="" />
              <p id="sg-invalid-error" className="text-sm text-danger">
                Describe the condition so borrowers know what to expect.
              </p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="sg-disabled">Owner</Label>
              <Input id="sg-disabled" disabled defaultValue="Ana" />
            </div>
          </form>
        </Section>

        <Section title="Status badges">
          <div className="flex flex-wrap gap-2">
            {STATUSES.map((status) => (
              <StatusBadge key={status} status={status} />
            ))}
          </div>
        </Section>

        <Section title="Silhouettes" flush>
          <Board label="Every category hung, at 96px and 48px">
            {CATEGORIES.map(({ id, label }) => (
              <figure key={id} className="flex flex-col items-center gap-2 text-on-board">
                <div className="flex items-end gap-3">
                  <ToolSilhouette category={id} variant="hung" />
                  <ToolSilhouette category={id} variant="hung" className="size-12" />
                </div>
                <figcaption className="text-sm">{label}</figcaption>
              </figure>
            ))}
          </Board>
          {/* Outlines appear only on tool tiles, which are never smaller than 96px. */}
          <Board label="Every category as an outline">
            {CATEGORIES.map(({ id, label }) => (
              <figure key={id} className="flex flex-col items-center gap-2 text-on-board">
                <ToolSilhouette category={id} variant="outline" />
                <figcaption className="text-sm">{label}</figcaption>
              </figure>
            ))}
          </Board>
        </Section>

        <Section title="Tool cards" flush>
          <Board label="Tool cards in every state">
            <ToolCard name="Cordless drill" category="power_tools" status="available" ownerName="Ana" href="#" />
            <ToolCard
              name="Extension ladder"
              category="ladders"
              status="on_loan"
              returnDate="2026-01-17"
              today={TODAY}
              ownerName="Bruno"
              href="#"
            />
            <ToolCard
              name="Window cleaning kit"
              category="cleaning"
              status="overdue"
              returnDate="2026-01-12"
              today={TODAY}
              ownerName="Carla"
              trustedLender
              href="#"
            />
            <ToolCard name={LONG_NAME} category="hand_tools" status="available" ownerName="Dmitri Alexandrovich Vasquez-Okonkwo" trustedLender href="#" />
            <ToolCard name="Garden shovel" category="garden" status="available" />
            <ToolCard name="Four-person tent" category="camping" status="on_loan" returnDate="2026-02-02" today={TODAY} />
            <ToolCard name="Folding table" category="party_kitchen" status="overdue" returnDate="2026-01-13" today={TODAY} />
            <ToolCard name="Toolbox with sockets" category="other" status="available" />
          </Board>
        </Section>

        <Section title="Motion">
          <p className="text-muted-foreground">
            The tool lifts off when it is lent and settles back when it is returned. With reduced
            motion, the change is instant.
          </p>
          <MotionDemo today={TODAY} />
        </Section>

        <Section title="Empty, no-results, and error states" flush>
          <EmptyBoard>
            <EmptyState
              surface="board"
              illustration={<ToolSilhouette category="other" variant="outline" />}
              title="The board is empty"
              description="Nobody has listed a tool yet. Be the first to lend one."
              action={
                <Button variant="tag">
                  <PlusIcon aria-hidden />
                  List a tool
                </Button>
              }
            />
          </EmptyBoard>
          <EmptyBoard>
            <EmptyState
              surface="board"
              illustration={<ToolSilhouette category="camping" variant="outline" />}
              title="Nobody has listed camping gear yet"
              description="Try another category, or check back later."
              action={<Button variant="secondary">Show all tools</Button>}
            />
          </EmptyBoard>
          <div className="mx-auto grid w-full max-w-7xl gap-6 px-4 sm:grid-cols-2 sm:px-6">
            <div className="rounded-xl border border-line">
              <EmptyState
                title="No requests yet"
                description="When a neighbor asks to borrow one of your tools, it shows up here."
              />
            </div>
            <div className="rounded-xl border border-line">
              <EmptyState
                role="alert"
                title="We couldn't load the board"
                description="Check your connection and try again."
                action={
                  <Button variant="outline">
                    <RefreshCwIcon aria-hidden />
                    Try again
                  </Button>
                }
              />
            </div>
          </div>
        </Section>

        <Section title="Loading" flush>
          <BoardSkeleton count={5} />
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
            <ListSkeleton rows={3} label="Loading requests" />
          </div>
        </Section>

        <Section title="Sheets and dialogs">
          <OverlayDemos />
        </Section>
      </main>
    </div>
  );
}

function Section({
  title,
  flush = false,
  children,
}: {
  title: string;
  /** Lets boards span the full width. */
  flush?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-6 pt-10">
      <h2 className="mx-auto w-full max-w-7xl px-4 text-2xl sm:px-6">{title}</h2>
      {flush ? (
        children
      ) : (
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 sm:px-6">{children}</div>
      )}
    </section>
  );
}
