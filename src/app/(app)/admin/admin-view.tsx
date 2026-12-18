"use client";

import { useQuery } from "convex/react";
import { ShieldAlertIcon } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "../../../../convex/_generated/api";
import { EmptyState } from "@/components/empty-state";
import { ListSkeleton } from "@/components/skeletons";
import { buttonVariants } from "@/components/ui/button";
import { AdminAutomation } from "./admin-automation";
import { AdminListings } from "./admin-listings";
import { AdminLoans } from "./admin-loans";
import { AdminNeighbors } from "./admin-neighbors";

const VIEWS = [
  { id: "loans", label: "Loans" },
  { id: "listings", label: "Listings" },
  { id: "neighbors", label: "Neighbors" },
  { id: "automation", label: "Automation" },
] as const;

type View = (typeof VIEWS)[number]["id"];

export function AdminView() {
  const me = useQuery(api.users.me);
  const param = useSearchParams().get("view");
  const view: View = VIEWS.some((v) => v.id === param) ? (param as View) : "loans";

  if (me === undefined) return <ListSkeleton rows={3} label="Loading admin" />;

  // The server refuses every admin function for anyone else; this only keeps
  // the page from asking.
  if (me?.role !== "admin") {
    return (
      <EmptyState
        role="alert"
        illustration={<ShieldAlertIcon />}
        title="This page is for admins"
        description="You're signed in, but your account can't open the admin pages."
        action={
          <Link href="/board" className={buttonVariants()}>
            Go to the board
          </Link>
        }
      />
    );
  }

  return (
    <>
      <h1 className="text-3xl">Admin</h1>
      <p className="mt-1 text-muted-foreground">Every loan and listing, the neighbors, and how notifications are doing.</p>

      <nav aria-label="Admin sections" className="mt-6 overflow-x-auto border-b border-line">
        <ul role="list" className="flex gap-1">
          {VIEWS.map(({ id, label }) => (
            <li key={id}>
              <Link
                href={id === "loans" ? "/admin" : `/admin?view=${id}`}
                scroll={false}
                aria-current={id === view ? "page" : undefined}
                className="-mb-px inline-flex h-11 items-center border-b-3 border-transparent px-4 font-medium whitespace-nowrap text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none aria-[current=page]:border-board aria-[current=page]:text-foreground dark:aria-[current=page]:border-ring"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-6">
        {view === "loans" ? <AdminLoans /> : null}
        {view === "listings" ? <AdminListings /> : null}
        {view === "neighbors" ? <AdminNeighbors /> : null}
        {view === "automation" ? <AdminAutomation /> : null}
      </div>
    </>
  );
}
