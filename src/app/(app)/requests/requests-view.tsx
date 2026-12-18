"use client";

import { useMutation, usePaginatedQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { BellIcon } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyState } from "@/components/empty-state";
import { ListSkeleton } from "@/components/skeletons";
import { StatusBadge } from "@/components/status-badge";
import { ToolSilhouette } from "@/components/tool-silhouette";
import { Button, buttonVariants } from "@/components/ui/button";
import { describeActivity } from "@/lib/activity";
import { describeLoanTiming, formatDateRange } from "@/lib/dates";
import { messageFor } from "@/lib/errors";
import { useClientDay } from "@/lib/use-client-day";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

type Loan = FunctionReturnType<typeof api.loans.listAsOwner>["page"][number];
type Side = "owner" | "borrower";

const PAGE_SIZE = 20;

const VIEWS = [
  { side: "owner", href: "/requests", label: "Incoming" },
  { side: "borrower", href: "/requests?view=mine", label: "My requests" },
] as const;

export function RequestsView() {
  const side: Side = useSearchParams().get("view") === "mine" ? "borrower" : "owner";
  const day = useClientDay();
  const [announcement, setAnnouncement] = useState("");

  return (
    <>
      <nav aria-label="Requests" className="mt-6 border-b border-line">
        <ul role="list" className="flex gap-1">
          {VIEWS.map((view) => (
            <li key={view.side}>
              <Link
                href={view.href}
                scroll={false}
                aria-current={view.side === side ? "page" : undefined}
                className="-mb-px inline-flex h-11 items-center border-b-3 border-transparent px-4 font-medium text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none aria-[current=page]:border-board aria-[current=page]:text-foreground dark:aria-[current=page]:border-ring"
              >
                {view.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {/* Confirms each action to screen reader users. */}
      <p role="status" className="sr-only">
        {announcement}
      </p>

      {day ? <LoanList key={side} side={side} day={day} onAnnounce={setAnnouncement} /> : <ListSkeleton rows={3} label="Loading requests" />}
    </>
  );
}

function LoanList({ side, day, onAnnounce }: { side: Side; day: string; onAnnounce: (text: string) => void }) {
  const { results, status, loadMore } = usePaginatedQuery(
    side === "owner" ? api.loans.listAsOwner : api.loans.listAsBorrower,
    { day },
    { initialNumItems: PAGE_SIZE },
  );

  if (status === "LoadingFirstPage") return <ListSkeleton rows={3} label="Loading requests" />;

  if (results.length === 0) {
    return side === "owner" ? (
      <EmptyState
        className="mt-6"
        illustration={<ToolSilhouette category="other" variant="outline" />}
        title="No requests yet"
        description="When a neighbor asks to borrow one of your tools, it shows up here."
      />
    ) : (
      <EmptyState
        className="mt-6"
        illustration={<ToolSilhouette category="other" variant="outline" />}
        title="You haven't asked for anything yet"
        description="Find a tool on the board and ask to borrow it."
        action={
          <Link href="/board" className={buttonVariants()}>
            Browse the board
          </Link>
        }
      />
    );
  }

  return (
    <>
      <ul role="list" aria-label={side === "owner" ? "Incoming requests" : "My requests"}>
        {results.map((loan) => (
          <LoanRow key={loan._id} loan={loan} side={side} today={day} onAnnounce={onAnnounce} />
        ))}
      </ul>
      {status === "CanLoadMore" || status === "LoadingMore" ? (
        <div className="mt-6 flex justify-center">
          <Button variant="secondary" pending={status === "LoadingMore"} onClick={() => loadMore(PAGE_SIZE)}>
            Show more
          </Button>
        </div>
      ) : null}
    </>
  );
}

/** Tool, person, dates, status, and the next possible action. Stacks on phones. */
function LoanRow({
  loan,
  side,
  today,
  onAnnounce,
}: {
  loan: Loan;
  side: Side;
  today: string;
  onAnnounce: (text: string) => void;
}) {
  const person = loan.otherPerson.displayName;
  const timing = describeLoanTiming(loan, today);
  const now = useNow();
  const overdue = loan.status === "overdue";

  return (
    <li
      className={cn(
        "relative flex flex-col gap-4 border-b border-line py-4 sm:flex-row sm:items-center sm:gap-6",
        // A tag-colored bar marks overdue rows; the badge and the timing say it in words.
        overdue && "pl-4 before:absolute before:inset-y-3 before:left-0 before:w-1 before:rounded-full before:bg-tag",
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <div className="flex size-14 shrink-0 items-center justify-center rounded-md bg-board text-on-board">
          <ToolSilhouette category={loan.tool.category} variant="hung" className="size-10" />
        </div>
        <div className="min-w-0">
          <h2 className="font-heading text-lg leading-tight font-semibold break-words">{loan.tool.name}</h2>
          <p className="text-sm text-muted-foreground">
            {side === "owner" ? `Asked by ${person}` : `Lent by ${person}`}
            {loan.tool.removed ? " · No longer on the board" : ""}
          </p>
          {loan.activity[0] && now !== null ? (
            <p className="mt-1 flex items-center gap-1 text-[13px] text-muted-foreground">
              <BellIcon className="size-3.5 shrink-0" aria-hidden />
              {describeActivity(loan.activity[0], now)}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-1 sm:w-48">
        <span className="tabular-nums">{formatDateRange(loan.startDate, loan.endDate)}</span>
        {timing ? (
          <span className={cn("text-sm tabular-nums", overdue ? "font-semibold text-foreground" : "text-muted-foreground")}>
            {timing}
          </span>
        ) : null}
      </div>

      <div className="sm:w-32">
        <StatusBadge status={loan.status} />
      </div>

      <div className="sm:w-64 sm:text-right">
        <NextAction loan={loan} side={side} onAnnounce={onAnnounce} />
      </div>
    </li>
  );
}

/** The one or two things this person can do next, or a short note. */
function NextAction({ loan, side, onAnnounce }: { loan: Loan; side: Side; onAnnounce: (text: string) => void }) {
  const approve = useMutation(api.loans.approve);
  const decline = useMutation(api.loans.decline);
  const cancel = useMutation(api.loans.cancel);
  const markReturned = useMutation(api.loans.markReturned);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const person = loan.otherPerson.displayName;
  const tool = loan.tool.name;
  const dates = formatDateRange(loan.startDate, loan.endDate);
  const fullWidth = "w-full sm:w-auto";

  if (side === "owner" && loan.status === "pending") {
    return (
      <div className="grid gap-2">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
          <Button
            pending={pending}
            // Each label starts with the visible text, so voice control finds the button.
            aria-label={pending ? undefined : `Approve ${person}'s request for ${tool}`}
            onClick={async () => {
              setPending(true);
              setError(null);
              try {
                await approve({ loanId: loan._id });
                onAnnounce(`Approved ${person}'s request for ${tool}.`);
              } catch (e) {
                setError(messageFor(e));
              } finally {
                setPending(false);
              }
            }}
          >
            {pending ? "Approving…" : "Approve"}
          </Button>
          <ConfirmDialog
            triggerLabel="Decline"
            triggerAriaLabel={`Decline ${person}'s request for ${tool}`}
            title={`Decline ${person}'s request?`}
            description={`${person} asked for your ${tool}, ${dates}. We'll let them know.`}
            confirmLabel="Decline"
            pendingLabel="Declining…"
            cancelLabel="Keep request"
            destructive
            onConfirm={() => decline({ loanId: loan._id })}
            onDone={() => onAnnounce(`Declined ${person}'s request for ${tool}.`)}
          />
        </div>
        {error ? (
          <p role="alert" className="text-sm text-danger sm:text-right">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  if (side === "owner" && (loan.status === "approved" || loan.status === "overdue")) {
    return (
      <ConfirmDialog
        className={fullWidth}
        triggerLabel="Mark as returned"
        triggerAriaLabel={`Mark as returned: ${tool}`}
        triggerVariant={loan.status === "overdue" ? "default" : "outline"}
        title={`Is your ${tool} back?`}
        description={`Mark it as returned once ${person} has given it back. We'll let them know.`}
        confirmLabel="Mark as returned"
        pendingLabel="Saving…"
        cancelLabel="Not yet"
        onConfirm={() => markReturned({ loanId: loan._id })}
        onDone={() => onAnnounce(`Marked ${tool} as returned.`)}
      />
    );
  }

  if (side === "borrower" && loan.status === "pending") {
    return (
      <ConfirmDialog
        className={fullWidth}
        triggerLabel="Cancel request"
        triggerAriaLabel={`Cancel request for ${tool}`}
        title={`Cancel your request for ${tool}?`}
        description={`${person} won't need to answer it. You can ask again later.`}
        confirmLabel="Cancel request"
        pendingLabel="Cancelling…"
        cancelLabel="Keep request"
        destructive
        onConfirm={() => cancel({ loanId: loan._id })}
        onDone={() => onAnnounce(`Cancelled your request for ${tool}.`)}
      />
    );
  }

  if (side === "borrower" && loan.status === "overdue") {
    return <p className="text-sm font-medium">Please return it to {person}.</p>;
  }

  return null;
}
