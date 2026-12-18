"use client";

import { useConvexAuth, useMutation } from "convex/react";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "../../convex/_generated/api";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { messageFor } from "@/lib/errors";

type State = { status: "storing" } | { status: "ready" } | { status: "failed"; message: string };

/**
 * Creates the user row on first sign-in (users.store is idempotent), then
 * renders the page. Children can rely on requireUser succeeding.
 */
export function EnsureUser({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const { isAuthenticated } = useConvexAuth();
  const store = useMutation(api.users.store);
  const [state, setState] = useState<State>({ status: "storing" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    store({})
      .then(() => !cancelled && setState({ status: "ready" }))
      .catch((error: unknown) => !cancelled && setState({ status: "failed", message: messageFor(error) }));
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, store, attempt]);

  if (state.status === "ready" && isAuthenticated) return children;
  if (state.status === "failed") {
    return (
      <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
        <EmptyState
          role="alert"
          title="We couldn't open your account"
          description={state.message}
          action={
            <Button
              variant="outline"
              onClick={() => {
                setState({ status: "storing" });
                setAttempt((n) => n + 1);
              }}
            >
              Try again
            </Button>
          }
        />
      </main>
    );
  }
  return fallback;
}
