import { EnsureUser } from "@/components/ensure-user";
import { ListSkeleton } from "@/components/skeletons";

/**
 * Pages that need a session. src/proxy.ts sends visitors to sign-in before
 * they get here; this layout creates the user row before the page queries
 * Convex.
 */
export default function SignedInLayout({ children }: LayoutProps<"/">) {
  return <EnsureUser fallback={<PageLoading />}>{children}</EnsureUser>;
}

function PageLoading() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
      <ListSkeleton rows={3} label="Loading your account" />
    </main>
  );
}
