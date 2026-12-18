/**
 * Plain words for a loan's notifications (the automation ledger). The server
 * sends only type, status, and time; no email contents or error text.
 */

export type ActivityType =
  | "loan.requested"
  | "loan.cancelled"
  | "loan.approved"
  | "loan.declined"
  | "loan.returned"
  | "loan.overdue";

export type ActivityStatus = "queued" | "claimed" | "sent" | "failed" | "skipped";

export type Activity = { type: ActivityType; status: ActivityStatus; at: number; waiting?: boolean };

/** What each notification tells, and to whom. */
export const ACTIVITY_LABEL: Record<ActivityType, { sent: string; what: string }> = {
  "loan.requested": { sent: "Owner notified of the request", what: "Request notice to the owner" },
  "loan.cancelled": { sent: "Owner notified of the cancellation", what: "Cancellation notice to the owner" },
  "loan.approved": { sent: "Borrower notified of the approval", what: "Approval notice to the borrower" },
  "loan.declined": { sent: "Borrower notified", what: "Decline notice to the borrower" },
  "loan.returned": { sent: "Borrower notified of the return", what: "Return notice to the borrower" },
  "loan.overdue": { sent: "Reminder sent", what: "Overdue reminder to the borrower" },
};

/** "just now", "5 minutes ago", "2 hours ago", "yesterday", "3 days ago". */
export function timeAgo(at: number, now: number): string {
  const minutes = Math.floor(Math.max(0, now - at) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

/** One line for a notification: "Reminder sent 2 days ago", "Notification failed". */
export function describeActivity(activity: Activity, now: number): string {
  if (activity.status === "sent") return `${ACTIVITY_LABEL[activity.type].sent} ${timeAgo(activity.at, now)}`;
  if (activity.status === "failed") return "Notification failed. An admin can send it again.";
  if (activity.status === "skipped") return "Notification skipped: it was no longer true";
  // True whether notifications are on (an admin can send it) or off, as in the demo.
  if (activity.waiting) return "Notification not sent yet";
  return "Notification on its way";
}
