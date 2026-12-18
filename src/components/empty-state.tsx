import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type EmptyStateProps = {
  title: string;
  description?: ReactNode;
  /** A silhouette outline or icon. Decorative. */
  illustration?: ReactNode;
  /** One next step, such as a button. */
  action?: ReactNode;
  /** "board": light text on the shadow board. "plain": on the page ground. */
  surface?: "board" | "plain";
  /** Use "alert" for errors so screen readers announce them. */
  role?: "status" | "alert";
  className?: string;
};

/** Empty, no-results, and error states share this layout. */
export function EmptyState({
  title,
  description,
  illustration,
  action,
  surface = "plain",
  role,
  className,
}: EmptyStateProps) {
  return (
    <div
      role={role}
      className={cn(
        "mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-10 text-center",
        surface === "board" ? "text-on-board" : "text-foreground",
        className,
      )}
    >
      {illustration ? (
        <div
          aria-hidden
          className={cn(
            "mb-1 [&_svg]:size-20",
            surface === "board" ? "text-on-board/75" : "text-muted-foreground",
          )}
        >
          {illustration}
        </div>
      ) : null}
      <h2 className="font-heading text-xl font-semibold">{title}</h2>
      {description ? (
        <p
          className={cn(
            "text-base",
            surface === "board" ? "text-on-board/85" : "text-muted-foreground",
          )}
        >
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
