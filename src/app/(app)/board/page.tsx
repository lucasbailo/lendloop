"use client";

import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { EmptyBoard } from "@/components/board";
import { EmptyState } from "@/components/empty-state";
import { ToolSilhouette } from "@/components/tool-silhouette";

// Placeholder until task 05 builds the tool board.
export default function BoardPage() {
  const me = useQuery(api.users.me);

  return (
    <main className="flex flex-1 flex-col">
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
        <h1 className="text-3xl">{me ? `Hi, ${me.displayName}` : "Hi"}</h1>
        <p className="mt-1 text-muted-foreground">The tool board is coming next.</p>
      </div>
      <EmptyBoard>
        <EmptyState
          surface="board"
          illustration={<ToolSilhouette category="other" variant="outline" />}
          title="The board is empty"
          description="Tools your neighbors list will hang here."
        />
      </EmptyBoard>
    </main>
  );
}
