"use client";

import { useMutation, usePaginatedQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ShieldCheckIcon } from "lucide-react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { EmptyState } from "@/components/empty-state";
import { ListSkeleton } from "@/components/skeletons";
import { Button } from "@/components/ui/button";
import { messageFor } from "@/lib/errors";

type Neighbor = FunctionReturnType<typeof api.admin.listNeighbors>["page"][number];

const PAGE_SIZE = 50;

/** Everyone who has signed in, and the Trusted Lender badge. */
export function AdminNeighbors() {
  const { results, status, loadMore } = usePaginatedQuery(api.admin.listNeighbors, {}, { initialNumItems: PAGE_SIZE });
  const [announcement, setAnnouncement] = useState("");

  if (status === "LoadingFirstPage") return <ListSkeleton rows={4} label="Loading neighbors" />;
  if (results.length === 0) return <EmptyState title="Nobody yet" description="Neighbors appear here after they sign in." />;

  return (
    <>
      <p className="mb-2 max-w-prose text-sm text-muted-foreground">
        A Trusted Lender badge shows on every tool the neighbor lends. Emails stay private, here too.
      </p>
      <p role="status" className="sr-only">
        {announcement}
      </p>
      <ul role="list" aria-label="Neighbors">
        {results.map((person) => (
          <NeighborRow key={person._id} person={person} onChange={setAnnouncement} />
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

function NeighborRow({ person, onChange }: { person: Neighbor; onChange: (text: string) => void }) {
  const setTrusted = useMutation(api.admin.setTrustedLender);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setPending(true);
    setError(null);
    try {
      await setTrusted({ userId: person._id, trusted: !person.trustedLender });
      onChange(`${person.displayName} is ${person.trustedLender ? "no longer" : "now"} a Trusted Lender.`);
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setPending(false);
    }
  }

  return (
    <li className="flex flex-col gap-3 border-b border-line py-4 sm:flex-row sm:items-center sm:gap-6">
      <div className="min-w-0 flex-1">
        <h2 className="flex flex-wrap items-center gap-2 font-heading text-lg leading-tight font-semibold break-words">
          {person.displayName}
          {person.role === "admin" ? (
            <span className="rounded-md border border-line px-2 py-0.5 font-sans text-[13px] font-medium">Admin</span>
          ) : null}
        </h2>
        <p className="text-sm text-muted-foreground">
          {person.listedTools === 1 ? "1 tool listed" : `${person.listedTools} tools listed`}
        </p>
      </div>
      <div className="flex flex-col gap-1 sm:items-end">
        {person.trustedLender ? (
          <span className="inline-flex items-center gap-1 text-sm font-medium">
            <ShieldCheckIcon className="size-4" aria-hidden />
            Trusted Lender
          </span>
        ) : null}
        <Button
          variant={person.trustedLender ? "outline" : "default"}
          pending={pending}
          onClick={toggle}
          className="w-full sm:w-auto"
          // Each label starts with the visible text, so voice control finds the button.
          aria-label={`${person.trustedLender ? "Remove badge from" : "Mark as Trusted Lender:"} ${person.displayName}`}
        >
          {person.trustedLender ? "Remove badge" : "Mark as Trusted Lender"}
        </Button>
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </li>
  );
}
