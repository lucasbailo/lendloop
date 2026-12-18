"use client";

import { usePaginatedQuery } from "convex/react";
import { ShieldCheckIcon } from "lucide-react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { EmptyState } from "@/components/empty-state";
import { RemoveToolDialog } from "@/components/remove-tool-dialog";
import { ListSkeleton } from "@/components/skeletons";
import { StatusBadge } from "@/components/status-badge";
import { ToolSilhouette } from "@/components/tool-silhouette";
import { Button } from "@/components/ui/button";
import { categoryLabel } from "@/lib/categories";
import { useClientDay } from "@/lib/use-client-day";

const PAGE_SIZE = 25;

/** Every listed tool, with a way to remove any of them. */
export function AdminListings() {
  const day = useClientDay();
  const { results, status, loadMore } = usePaginatedQuery(api.tools.list, day ? { day } : "skip", {
    initialNumItems: PAGE_SIZE,
  });
  const [announcement, setAnnouncement] = useState("");

  if (status === "LoadingFirstPage") return <ListSkeleton rows={4} label="Loading listings" />;
  if (results.length === 0) return <EmptyState title="No listings" description="Nobody has listed a tool yet." />;

  return (
    <>
      <p role="status" className="sr-only">
        {announcement}
      </p>
      <ul role="list" aria-label="All listings">
        {results.map((tool) => (
          <li key={tool._id} className="flex flex-col gap-3 border-b border-line py-4 sm:flex-row sm:items-center sm:gap-6">
            <div className="flex min-w-0 flex-1 items-center gap-4">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-md bg-board text-on-board">
                <ToolSilhouette category={tool.category} variant="hung" className="size-9" />
              </div>
              <div className="min-w-0">
                <h2 className="font-heading text-lg leading-tight font-semibold break-words">{tool.name}</h2>
                <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
                  <span>{categoryLabel(tool.category)}</span>
                  <span aria-hidden>·</span>
                  <span>Lent by {tool.isOwn ? "you" : tool.owner.displayName}</span>
                  {tool.owner.trustedLender ? (
                    <span className="inline-flex items-center gap-0.5 font-medium text-foreground">
                      <ShieldCheckIcon className="size-3.5" aria-hidden />
                      Trusted lender
                    </span>
                  ) : null}
                </p>
              </div>
            </div>
            <StatusBadge status={tool.status} />
            <RemoveToolDialog toolId={tool._id} name={tool.name} onRemoved={(name) => setAnnouncement(`Removed ${name}.`)} />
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
