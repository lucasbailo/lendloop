import { auth } from "@clerk/nextjs/server";
import { Suspense } from "react";
import { EnsureUser } from "@/components/ensure-user";
import { ListSkeleton } from "@/components/skeletons";

/**
 * Every route in this group needs a session. Visitors go to sign-in and come
 * back afterwards. This is a convenience for the UI: Convex checks the session
 * again in every function.
 */
export default function SignedInLayout({ children }: LayoutProps<"/">) {
  return (
    // Reading the session is request data, so it waits inside Suspense
    // (required with cacheComponents).
    <Suspense fallback={<PageLoading />}>
      <RequireSession>{children}</RequireSession>
    </Suspense>
  );
}

async function RequireSession({ children }: { children: React.ReactNode }) {
  const { userId, redirectToSignIn } = await auth();
  if (!userId) return redirectToSignIn();
  return <EnsureUser fallback={<PageLoading />}>{children}</EnsureUser>;
}

function PageLoading() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
      <ListSkeleton rows={3} label="Loading your account" />
    </main>
  );
}
