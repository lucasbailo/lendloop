"use client";

import { usePaginatedQuery } from "convex/react";
import { PlusIcon } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Board, EmptyBoard } from "@/components/board";
import { CategoryFilter } from "@/components/category-filter";
import { EmptyState } from "@/components/empty-state";
import { RequestSheet, type BoardTool } from "@/components/request-sheet";
import { BoardSkeleton } from "@/components/skeletons";
import { ToolCard } from "@/components/tool-card";
import { ToolSilhouette } from "@/components/tool-silhouette";
import { Button, buttonVariants } from "@/components/ui/button";
import { categoryLabel, isCategory } from "@/lib/categories";
import { formatDateRange } from "@/lib/dates";
import { useClientDay } from "@/lib/use-client-day";

const PAGE_SIZE = 20;

export function BoardView() {
  const param = useSearchParams().get("category");
  // An unknown category in the URL shows every tool rather than an error.
  const category = isCategory(param) ? param : undefined;
  const day = useClientDay();
  const { results, status, loadMore } = usePaginatedQuery(
    api.tools.list,
    day ? { day, category } : "skip",
    { initialNumItems: PAGE_SIZE },
  );
  const [asking, setAsking] = useState<BoardTool | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  return (
    <>
      <div className="mx-auto w-full max-w-7xl px-4 pb-6 sm:px-6">
        <CategoryFilter current={category} />
        {/* Confirms a request where the person is looking, and says what happens next. */}
        <div role="status" className="empty:hidden mt-4">
          {sent ? (
            <p className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
              <span>{sent}</span>
              <Link href="/requests?view=mine" className={buttonVariants({ variant: "outline" })}>
                See my requests
              </Link>
            </p>
          ) : null}
        </div>
      </div>

      {status === "LoadingFirstPage" ? (
        <BoardSkeleton />
      ) : results.length === 0 ? (
        <EmptyBoard>
          {category ? (
            <EmptyState
              surface="board"
              illustration={<ToolSilhouette category={category} variant="outline" />}
              title={`Nobody has listed anything in ${categoryLabel(category)} yet`}
              description="Try another category, or check back later."
              action={
                <Link href="/board" scroll={false} className={buttonVariants({ variant: "secondary" })}>
                  Show all tools
                </Link>
              }
            />
          ) : (
            <EmptyState
              surface="board"
              illustration={<ToolSilhouette category="other" variant="outline" />}
              title="The board is empty"
              description="Nobody has listed a tool yet. Be the first to lend one."
              action={
                <Link href="/my-listings?new=1" className={buttonVariants({ variant: "tag" })}>
                  <PlusIcon aria-hidden />
                  List a tool
                </Link>
              }
            />
          )}
        </EmptyBoard>
      ) : (
        <div className="pegboard flex flex-col pb-8">
          <Board label={category ? `${categoryLabel(category)} tools` : "All tools"}>
            {results.map((tool) => (
              <ToolCard
                key={tool._id}
                name={tool.name}
                category={tool.category}
                status={tool.status}
                returnDate={tool.returnDate}
                today={day ?? undefined}
                ownerName={tool.isOwn ? "You" : tool.owner.displayName}
                trustedLender={tool.owner.trustedLender}
                // Your own tools open in My listings; anyone else's opens "Ask to borrow".
                href={tool.isOwn ? "/my-listings" : undefined}
                onSelect={tool.isOwn ? undefined : () => setAsking(tool)}
              />
            ))}
          </Board>
          {status === "CanLoadMore" || status === "LoadingMore" ? (
            <div className="flex justify-center px-4">
              <Button
                variant="secondary"
                pending={status === "LoadingMore"}
                onClick={() => loadMore(PAGE_SIZE)}
              >
                Show more tools
              </Button>
            </div>
          ) : null}
        </div>
      )}
      <RequestSheet
        tool={asking}
        onOpenChange={(open) => !open && setAsking(null)}
        onRequested={(tool, range) =>
          setSent(
            `Request sent. ${tool.owner.displayName} will see you asked for ${tool.name}, ${formatDateRange(range.startDate, range.endDate)}.`,
          )
        }
      />
    </>
  );
}
