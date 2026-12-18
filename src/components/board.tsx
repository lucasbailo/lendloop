import { Children, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The shadow board: a full-width green field with peg holes. Tools sit
 * directly on it, two per row on phones and up to five on wide screens.
 */
export function Board({
  label,
  children,
  compact = false,
  className,
}: {
  /** Names the list for screen readers, such as "Available tools". */
  label: string;
  children: ReactNode;
  /** At most four per row, for a board that shares the width with other content. */
  compact?: boolean;
  className?: string;
}) {
  return (
    <section aria-label={label} className={cn("pegboard w-full", className)}>
      <ul
        role="list"
        className={cn(
          "mx-auto grid max-w-7xl grid-cols-2 gap-x-4 gap-y-8 px-4 py-8 sm:grid-cols-3 sm:gap-x-6 sm:px-6",
          compact ? "xl:grid-cols-4" : "lg:grid-cols-4 xl:grid-cols-5",
        )}
      >
        {Children.map(children, (child) => (child ? <li>{child}</li> : null))}
      </ul>
    </section>
  );
}

/** A board with nothing on it yet, for empty and error states. */
export function EmptyBoard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={cn("pegboard w-full", className)}>
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">{children}</div>
    </section>
  );
}
