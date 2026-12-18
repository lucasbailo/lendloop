"use client";

import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { ConfirmDialog } from "@/components/confirm-dialog";

/** Asks before taking a tool off the board. */
export function RemoveToolDialog({
  toolId,
  name,
  onRemoved,
}: {
  toolId: Id<"tools">;
  name: string;
  onRemoved: (name: string) => void;
}) {
  const remove = useMutation(api.tools.remove);
  return (
    <ConfirmDialog
      triggerLabel="Remove"
      triggerAriaLabel={`Remove ${name}`}
      title={`Remove ${name}?`}
      description="It comes off the board, and any requests waiting for your answer are declined. A loan in progress continues until it is returned."
      confirmLabel="Remove"
      pendingLabel="Removing…"
      cancelLabel="Keep it"
      destructive
      onConfirm={() => remove({ toolId })}
      onDone={() => onRemoved(name)}
    />
  );
}
