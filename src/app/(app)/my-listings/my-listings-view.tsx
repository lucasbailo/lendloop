"use client";

import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { PlusIcon } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import type { Doc } from "../../../../convex/_generated/dataModel";
import { EmptyState } from "@/components/empty-state";
import { RemoveToolDialog } from "@/components/remove-tool-dialog";
import { ListSkeleton } from "@/components/skeletons";
import { StatusBadge } from "@/components/status-badge";
import { ToolFormSheet, type ToolDraft } from "@/components/tool-form-sheet";
import { ToolSilhouette } from "@/components/tool-silhouette";
import { Button } from "@/components/ui/button";
import { categoryLabel, conditionLabel } from "@/lib/categories";
import { formatDate } from "@/lib/dates";
import { useClientDay } from "@/lib/use-client-day";

type Listing = FunctionReturnType<typeof api.tools.listMine>[number];

export function MyListingsView() {
  const day = useClientDay();
  const listings = useQuery(api.tools.listMine, day ? { day } : "skip");
  const router = useRouter();
  const pathname = usePathname();
  // "List a tool" on an empty board links here with ?new=1.
  const startsNew = useSearchParams().get("new") === "1";

  const [sheet, setSheet] = useState<{ open: boolean; tool?: ToolDraft & { _id: Doc<"tools">["_id"] } }>({
    open: startsNew,
  });
  const [announcement, setAnnouncement] = useState("");

  function openSheet(tool?: Listing) {
    setSheet({ open: true, tool: tool && pick(tool) });
  }

  function closeSheet(open: boolean) {
    setSheet((s) => ({ ...s, open }));
    if (!open && startsNew) router.replace(pathname, { scroll: false });
  }

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl">My listings</h1>
          <p className="mt-1 text-muted-foreground">The tools you lend to your neighbors.</p>
        </div>
        <Button onClick={() => openSheet()} className="w-full sm:w-auto">
          <PlusIcon aria-hidden />
          List a tool
        </Button>
      </div>

      {/* Confirms each save and removal to screen reader users. */}
      <p role="status" className="sr-only">
        {announcement}
      </p>

      <div className="mt-8">
        {listings === undefined ? (
          <ListSkeleton rows={3} label="Loading your listings" />
        ) : listings.length === 0 ? (
          <div className="rounded-xl border border-line">
            <EmptyState
              illustration={<ToolSilhouette category="other" variant="outline" />}
              title="You haven't listed anything yet"
              description="List a tool you rarely use. A neighbor will thank you."
              action={
                <Button onClick={() => openSheet()}>
                  <PlusIcon aria-hidden />
                  List a tool
                </Button>
              }
            />
          </div>
        ) : (
          <ul role="list" aria-label="Your tools" className="border-t border-line">
            {listings.map((tool) => (
              <ListingRow
                key={tool._id}
                tool={tool}
                onEdit={() => openSheet(tool)}
                onRemoved={(name) => setAnnouncement(`Removed ${name}.`)}
              />
            ))}
          </ul>
        )}
      </div>

      <ToolFormSheet
        open={sheet.open}
        onOpenChange={closeSheet}
        tool={sheet.tool}
        onSaved={(name, action) => setAnnouncement(`${action === "listed" ? "Listed" : "Updated"} ${name}.`)}
      />
    </main>
  );
}

function pick(tool: Listing) {
  return {
    _id: tool._id,
    name: tool.name,
    category: tool.category,
    condition: tool.condition,
    description: tool.description,
  };
}

/** One tool: what it is, its status, and what its owner can do. Stacks on phones. */
function ListingRow({
  tool,
  onEdit,
  onRemoved,
}: {
  tool: Listing;
  onEdit: () => void;
  onRemoved: (name: string) => void;
}) {
  return (
    <li className="flex flex-col gap-4 border-b border-line py-4 sm:flex-row sm:items-center sm:gap-6">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <div className="flex size-14 shrink-0 items-center justify-center rounded-md bg-board text-on-board">
          <ToolSilhouette category={tool.category} variant="hung" className="size-10" />
        </div>
        <div className="min-w-0">
          <h2 className="font-heading text-lg leading-tight font-semibold break-words">{tool.name}</h2>
          <p className="text-sm text-muted-foreground">
            {categoryLabel(tool.category)} · {conditionLabel(tool.condition)}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:w-56 sm:flex-col sm:items-start">
        <StatusBadge status={tool.status} />
        {tool.returnDate ? (
          <span className="text-sm text-muted-foreground tabular-nums">
            {tool.status === "overdue" ? "Was due" : "Back"} {formatDate(tool.returnDate)}
          </span>
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <Button variant="outline" onClick={onEdit} aria-label={`Edit ${tool.name}`}>
          Edit
        </Button>
        <RemoveToolDialog toolId={tool._id} name={tool.name} onRemoved={onRemoved} />
      </div>
    </li>
  );
}
