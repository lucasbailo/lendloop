"use client";

import { UserButton } from "@clerk/nextjs";
import { AuthLoading, Authenticated, Unauthenticated, useQuery } from "convex/react";
import { MenuIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { api } from "../../convex/_generated/api";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/board", label: "Board" },
  { href: "/my-listings", label: "My listings" },
  { href: "/requests", label: "Requests" },
] as const;

/** The bar on every page: name, navigation, theme choice, and the session. */
export function SiteHeader() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6">
        <Link
          href="/"
          className="rounded-md font-heading text-xl font-semibold focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
        >
          LendLoop
        </Link>
        <div className="flex items-center gap-1 sm:gap-2">
          <Authenticated>
            {/* usePathname reads the URL, so it waits inside Suspense (cacheComponents). */}
            <Suspense fallback={<Nav current={null} />}>
              <CurrentNav />
            </Suspense>
          </Authenticated>
          <ThemeToggle />
          <AuthLoading>
            <Skeleton role="status" className="size-9 rounded-full" aria-label="Checking your session" />
          </AuthLoading>
          <Unauthenticated>
            <Link href="/sign-in" className={buttonVariants({ variant: "outline" })}>
              Sign in
            </Link>
          </Unauthenticated>
          <Authenticated>
            <div className="flex size-11 items-center justify-center">
              <UserButton />
            </div>
          </Authenticated>
        </div>
      </div>
    </header>
  );
}

function CurrentNav() {
  return <Nav current={usePathname()} />;
}

function Nav({ current }: { current: string | null }) {
  const me = useQuery(api.users.me);
  // Admins also see Admin. The server refuses admin functions to anyone else.
  const links = me?.role === "admin" ? [...NAV, { href: "/admin", label: "Admin" } as const] : NAV;
  return (
    <>
      {/* Links on wider screens */}
      <nav aria-label="Main" className="hidden items-center gap-1 sm:flex">
        {links.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            aria-current={current === href ? "page" : undefined}
            className={cn(
              buttonVariants({ variant: "ghost" }),
              "aria-[current=page]:bg-muted aria-[current=page]:text-foreground",
            )}
          >
            {label}
          </Link>
        ))}
      </nav>
      {/* A menu on phones, where the links do not fit */}
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon" aria-label="Open menu" className="sm:hidden" />}
        >
          <MenuIcon aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          {links.map(({ href, label }) => (
            <DropdownMenuItem
              key={href}
              render={<Link href={href} aria-current={current === href ? "page" : undefined} />}
            >
              {label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
