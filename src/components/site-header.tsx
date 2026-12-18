"use client";

import { UserButton } from "@clerk/nextjs";
import { AuthLoading, Authenticated, Unauthenticated } from "convex/react";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

/** The bar on every page: name, theme choice, and the session. */
export function SiteHeader() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="rounded-md font-heading text-xl font-semibold focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
        >
          LendLoop
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <AuthLoading>
            <Skeleton className="size-9 rounded-full" aria-label="Checking your session" />
          </AuthLoading>
          <Unauthenticated>
            <Link href="/sign-in" className={buttonVariants({ variant: "outline" })}>
              Sign in
            </Link>
          </Unauthenticated>
          <Authenticated>
            <Link href="/board" className={buttonVariants({ variant: "ghost" })}>
              Board
            </Link>
            <UserButton />
          </Authenticated>
        </div>
      </div>
    </header>
  );
}
