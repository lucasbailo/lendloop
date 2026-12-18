"use client";

import { usePaginatedQuery } from "convex/react";
import { ArrowRightIcon } from "lucide-react";
import { api } from "../../../../convex/_generated/api";
import { EmptyState } from "@/components/empty-state";
import { ListSkeleton } from "@/components/skeletons";
import { StatusBadge } from "@/components/status-badge";
import { ToolSilhouette } from "@/components/tool-silhouette";
import { Button } from "@/components/ui/button";
import { formatDateRange } from "@/lib/dates";
import { useClientDay } from "@/lib/use-client-day";
import { cn } from "@/lib/utils";
import { ActivityList } from "./activity-list";

const PAGE_SIZE = 25;

/** Every loan, newest first, with who lends to whom and its notifications. */
export function AdminLoans() {
  const day = useClientDay();
  const { results, status, loadMore } = usePaginatedQuery(
    api.admin.listLoans,
    day ? { day } : "skip",
    { initialNumItems: PAGE_SIZE },
  );

  if (status === "LoadingFirstPage") return <ListSkeleton rows={4} label="Loading loans" />;
  if (results.length === 0) {
    return <EmptyState title="No loans yet" description="Requests and loans appear here as soon as neighbors ask." />;
  }

  return (
    <>
      <ul role="list" aria-label="All loans">
        {results.map((loan) => (
          <li
            key={loan._id}
            className={cn(
              "relative grid gap-3 border-b border-line py-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto_minmax(0,2fr)] sm:items-start sm:gap-6",
              loan.status === "overdue" &&
                "pl-4 before:absolute before:inset-y-3 before:left-0 before:w-1 before:rounded-full before:bg-tag",
            )}
          >
            <div className="flex min-w-0 items-center gap-4">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-md bg-board text-on-board">
                <ToolSilhouette category={loan.tool.category} variant="hung" className="size-9" />
              </div>
              <div className="min-w-0">
                <h2 className="font-heading text-lg leading-tight font-semibold break-words">{loan.tool.name}</h2>
                <p className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
                  <span>{loan.owner}</span>
                  <ArrowRightIcon className="size-3.5" aria-label="lends to" />
                  <span>{loan.borrower}</span>
                </p>
              </div>
            </div>
            <span className="tabular-nums sm:pt-1">{formatDateRange(loan.startDate, loan.endDate)}</span>
            <div className="sm:pt-0.5">
              <StatusBadge status={loan.status} />
            </div>
            <div>
              <h3 className="sr-only">Notifications</h3>
              <ActivityList activity={loan.activity} />
            </div>
          </li>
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
