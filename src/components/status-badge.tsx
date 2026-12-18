import {
  BanIcon,
  CalendarClockIcon,
  CheckIcon,
  CircleCheckIcon,
  ClockIcon,
  TriangleAlertIcon,
  Undo2Icon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

/** A tool's state on the board. */
export type ToolStatus = "available" | "on_loan" | "overdue";

/** A loan's stored status, plus "overdue", which is computed (see ARCHITECTURE.md). */
export type LoanStatus =
  | "pending"
  | "approved"
  | "declined"
  | "cancelled"
  | "returned"
  | "overdue";

export type Status = ToolStatus | LoanStatus;

const STATUS: Record<Status, { label: string; Icon: LucideIcon; className: string }> = {
  available: {
    label: "Available",
    Icon: CircleCheckIcon,
    className: "bg-primary text-primary-foreground",
  },
  on_loan: {
    label: "On loan",
    Icon: CalendarClockIcon,
    className: "border-line text-foreground",
  },
  overdue: {
    label: "Overdue",
    Icon: TriangleAlertIcon,
    className: "bg-tag text-on-tag",
  },
  pending: {
    label: "Pending",
    Icon: ClockIcon,
    className: "border-line bg-surface text-foreground",
  },
  approved: {
    label: "Approved",
    Icon: CheckIcon,
    className: "bg-primary text-primary-foreground",
  },
  declined: {
    label: "Declined",
    Icon: XIcon,
    className: "border-line text-muted-foreground",
  },
  cancelled: {
    label: "Cancelled",
    Icon: BanIcon,
    className: "border-line text-muted-foreground",
  },
  returned: {
    label: "Returned",
    Icon: Undo2Icon,
    className: "bg-surface text-muted-foreground",
  },
};

export function statusLabel(status: Status): string {
  return STATUS[status].label;
}

export function StatusBadge({
  status,
  className,
}: {
  status: Status;
  className?: string;
}) {
  const { label, Icon, className: tone } = STATUS[status];
  return (
    <span
      data-status={status}
      className={cn(
        "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-transparent px-2.5 text-sm font-medium whitespace-nowrap",
        tone,
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {label}
    </span>
  );
}
