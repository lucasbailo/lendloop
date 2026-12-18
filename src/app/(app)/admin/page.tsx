import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/skeletons";
import { AdminView } from "./admin-view";

// Signed-in pages wait for the session and the user's row before rendering
// (see EnsureUser in (app)/layout.tsx), so navigating here is not instant.
export const instant = false;

export const metadata: Metadata = { title: "Admin · LendLoop", robots: { index: false } };

export default function AdminPage() {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
      {/* The view reads ?view= from the URL, so it waits inside Suspense (cacheComponents). */}
      <Suspense fallback={<ListSkeleton rows={3} label="Loading admin" />}>
        <AdminView />
      </Suspense>
    </main>
  );
}
