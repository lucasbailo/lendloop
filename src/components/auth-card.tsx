import { Suspense, type ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Frames Clerk's sign-in and sign-up forms. They read the URL, so they render
 * inside Suspense (required with cacheComponents), with a placeholder of the
 * same size.
 */
export function AuthCard({ children }: { children: ReactNode }) {
  return (
    <main className="flex flex-1 items-start justify-center px-4 py-12">
      <Suspense fallback={<Skeleton role="status" className="h-[28rem] w-full max-w-100 rounded-xl" aria-label="Loading" />}>
        {children}
      </Suspense>
    </main>
  );
}
