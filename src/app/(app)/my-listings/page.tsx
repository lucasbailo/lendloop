import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { MyListingsView } from "./my-listings-view";

// Signed-in pages wait for the session and the user's row before rendering
// (see EnsureUser in (app)/layout.tsx), so navigating here is not instant.
export const instant = false;

export const metadata: Metadata = { title: "My listings · LendLoop" };

export default function MyListingsPage() {
  return (
    // The view reads ?new=1 from the URL, so it waits inside Suspense (cacheComponents).
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
          <ListSkeleton rows={3} label="Loading your listings" />
        </main>
      }
    >
      <MyListingsView />
    </Suspense>
  );
}
