import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { RequestsView } from "./requests-view";

// Signed-in pages wait for the session and the user's row before rendering
// (see EnsureUser in (app)/layout.tsx), so navigating here is not instant.
export const instant = false;

export const metadata: Metadata = { title: "Requests · LendLoop" };

export default function RequestsPage() {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
      <h1 className="text-3xl">Requests</h1>
      <p className="mt-1 text-muted-foreground">What neighbors asked you for, and what you asked them for.</p>
      {/* The view reads ?view= from the URL, so it waits inside Suspense (cacheComponents). */}
      <Suspense fallback={<ListSkeleton rows={3} label="Loading requests" />}>
        <RequestsView />
      </Suspense>
    </main>
  );
}
