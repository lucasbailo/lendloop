import { Board } from "@/components/board";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** A tool tile while the board loads. */
export function ToolCardSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-hidden>
      <div className="flex aspect-square items-center justify-center">
        <Skeleton className="size-[60%] rounded-none bg-on-board/12" />
      </div>
      <Skeleton className="h-5 w-3/4 rounded-sm bg-on-board/12" />
      <Skeleton className="h-4 w-1/2 rounded-sm bg-on-board/12" />
    </div>
  );
}

export function BoardSkeleton({ count = 10, label = "Loading tools" }: { count?: number; label?: string }) {
  return (
    <div role="status" aria-label={label}>
      <Board label={label}>
        {Array.from({ length: count }, (_, i) => (
          <ToolCardSkeleton key={i} />
        ))}
      </Board>
    </div>
  );
}

/** A request row (tool, person, dates, status, action) while a list loads. */
export function RowSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "flex flex-col gap-3 border-b border-line py-4 sm:flex-row sm:items-center sm:gap-6",
        className,
      )}
    >
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-7 w-24" />
      <Skeleton className="h-11 w-full sm:ml-auto sm:w-28" />
    </div>
  );
}

export function ListSkeleton({ rows = 4, label = "Loading" }: { rows?: number; label?: string }) {
  return (
    <div role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <RowSkeleton key={i} />
      ))}
    </div>
  );
}
