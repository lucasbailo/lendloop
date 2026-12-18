import type { Metadata } from "next";
import { Suspense } from "react";
import { BoardSkeleton } from "@/components/skeletons";
import { BoardView } from "./board-view";

// Signed-in pages wait for the session and the user's row before rendering
// (see EnsureUser in (app)/layout.tsx), so navigating here is not instant.
export const instant = false;

export const metadata: Metadata = { title: "The board · LendLoop" };

export default function BoardPage() {
  return (
    <main className="flex flex-1 flex-col">
      <div className="mx-auto w-full max-w-7xl px-4 pt-8 pb-6 sm:px-6">
        <h1 className="text-3xl">The board</h1>
        <p className="mt-1 text-muted-foreground">Every tool your neighbors lend, and whether it is free.</p>
      </div>
      {/* The filter reads the URL, so the view waits inside Suspense (cacheComponents). */}
      <Suspense fallback={<BoardSkeleton />}>
        <BoardView />
      </Suspense>
    </main>
  );
}
