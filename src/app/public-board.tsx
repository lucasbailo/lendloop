"use client";

import { AuthLoading, Authenticated, Unauthenticated, useQuery } from "convex/react";
import Link from "next/link";
import { api } from "../../convex/_generated/api";
import { Board, EmptyBoard } from "@/components/board";
import { EmptyState } from "@/components/empty-state";
import { BoardSkeleton } from "@/components/skeletons";
import { ToolCard } from "@/components/tool-card";
import { ToolSilhouette } from "@/components/tool-silhouette";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useClientDay } from "@/lib/use-client-day";

// Enough to show what LendLoop is without a long scroll on phones.
const SHOWN_ON_PUBLIC_PAGE = 8;

/** The page's one main action: sign in, or go to the board when already signed in. */
export function HomeCallToAction() {
  return (
    <>
      <AuthLoading>
        <Skeleton className="h-12 w-64" />
      </AuthLoading>
      <Unauthenticated>
        <Link href="/sign-in" className={buttonVariants({ variant: "tag", size: "lg" })}>
          Sign in to lend or borrow
        </Link>
      </Unauthenticated>
      <Authenticated>
        <Link href="/board" className={buttonVariants({ size: "lg" })}>
          Go to the board
        </Link>
      </Authenticated>
    </>
  );
}

/**
 * The live board of available tools. Visitors see only each tool's name and
 * category: that is all the public query returns.
 */
export function PublicBoard() {
  const day = useClientDay();
  const tools = useQuery(api.tools.listPublic, day ? { day } : "skip");

  if (tools === undefined) return <BoardSkeleton count={8} label="Loading available tools" />;

  if (tools.length === 0) {
    return (
      <EmptyBoard className="flex flex-col justify-center">
        <EmptyState
          surface="board"
          illustration={<ToolSilhouette category="other" variant="outline" />}
          title="Nothing is free to borrow right now"
          description="Every tool is out on loan, or nobody has listed one yet. Sign in to lend the first."
        />
      </EmptyBoard>
    );
  }

  const shown = tools.slice(0, SHOWN_ON_PUBLIC_PAGE);
  const more = tools.length - shown.length;

  return (
    <div className="pegboard flex flex-col pb-8">
      <p className="mx-auto w-full max-w-7xl px-4 pt-6 text-sm text-on-board/85 sm:px-6">
        {tools.length === 1 ? "1 tool" : `${tools.length} tools`} ready to borrow now
      </p>
      <Board label="Tools ready to borrow" compact>
        {shown.map((tool, index) => (
          <ToolCard key={`${index}-${tool.name}`} name={tool.name} category={tool.category} status="available" />
        ))}
      </Board>
      {more > 0 ? (
        <p className="mx-auto w-full max-w-7xl px-4 text-on-board sm:px-6">
          And {more} more. Sign in to see the whole board.
        </p>
      ) : null}
    </div>
  );
}
