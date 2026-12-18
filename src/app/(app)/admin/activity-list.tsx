"use client";

import { BellIcon, CircleAlertIcon } from "lucide-react";
import { describeActivity, type Activity } from "@/lib/activity";
import { useNow } from "@/lib/use-now";

/** A loan's recent notifications, newest first, in plain words. */
export function ActivityList({ activity }: { activity: Activity[] }) {
  const now = useNow();
  if (activity.length === 0) return <p className="text-sm text-muted-foreground">No notifications yet</p>;
  if (now === null) return null;
  return (
    <ul role="list" className="grid gap-1">
      {activity.map((item, index) => (
        <li key={index} className="flex items-start gap-1.5 text-sm text-muted-foreground">
          {item.status === "failed" || item.waiting ? (
            <CircleAlertIcon className="mt-0.5 size-3.5 shrink-0 text-danger" aria-hidden />
          ) : (
            <BellIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          )}
          <span className={item.status === "failed" || item.waiting ? "font-medium text-foreground" : undefined}>
            {describeActivity(item, now)}
          </span>
        </li>
      ))}
    </ul>
  );
}
