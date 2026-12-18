"use client";

import { RefreshCwIcon } from "lucide-react";
import { useEffect } from "react";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { messageFor } from "@/lib/errors";

/** The error state for a page: what happened in plain words, and a way to retry. */
export function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    // Error codes only: messages can contain user data.
    console.error("Page failed to load", (error as { digest?: string })?.digest ?? "");
  }, [error]);

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
      <EmptyState
        role="alert"
        title="We couldn't load this page"
        description={messageFor(error)}
        action={
          <Button variant="outline" onClick={retry}>
            <RefreshCwIcon aria-hidden />
            Try again
          </Button>
        }
      />
    </main>
  );
}
