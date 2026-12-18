"use client";

import { useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { useState, type FormEvent } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { DESCRIPTION_MAX, NAME_MAX } from "../../convex/lib/catalog";
import type { ErrorData } from "../../convex/lib/errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORIES, CONDITIONS, type Category, type Condition } from "@/lib/categories";
import { messageFor } from "@/lib/errors";

export type ToolDraft = {
  name: string;
  category: Category;
  condition: Condition;
  description: string;
};

const EMPTY: ToolDraft = { name: "", category: "power_tools", condition: "good", description: "" };
const CATEGORY_ITEMS = CATEGORIES.map((c) => ({ value: c.id, label: c.label }));
const CONDITION_ITEMS = CONDITIONS.map((c) => ({ value: c.id, label: c.label }));

type Field = "name" | "description";

/**
 * Lists a new tool, or edits one, in a side sheet. The server enforces the
 * same rules; the form only checks first so mistakes show up sooner.
 */
export function ToolFormSheet({
  open,
  onOpenChange,
  tool,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The tool to edit. Without it, the sheet lists a new tool. */
  tool?: ToolDraft & { _id: Id<"tools"> };
  /** Called with the saved name, for a confirmation message. */
  onSaved: (name: string, action: "listed" | "updated") => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        {/* Remounts per tool, so the fields start from that tool's values. */}
        {open ? (
          <ToolForm key={tool?._id ?? "new"} tool={tool} onDone={(name, action) => {
            onSaved(name, action);
            onOpenChange(false);
          }} />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function ToolForm({
  tool,
  onDone,
}: {
  tool?: ToolDraft & { _id: Id<"tools"> };
  onDone: (name: string, action: "listed" | "updated") => void;
}) {
  const create = useMutation(api.tools.create);
  const update = useMutation(api.tools.update);
  // Only the editable fields: the server's validator refuses anything else, such as _id.
  const [draft, setDraft] = useState<ToolDraft>(() =>
    tool
      ? { name: tool.name, category: tool.category, condition: tool.condition, description: tool.description }
      : EMPTY,
  );
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const set = <K extends keyof ToolDraft>(key: K, value: ToolDraft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (key === "name" || key === "description") setFieldErrors((e) => ({ ...e, [key]: undefined }));
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!draft.name.trim()) {
      setFieldErrors({ name: "Name is required." });
      document.getElementById("tool-name")?.focus();
      return;
    }
    setPending(true);
    try {
      if (tool) await update({ toolId: tool._id, ...draft });
      else await create(draft);
      onDone(draft.name.trim(), tool ? "updated" : "listed");
    } catch (error) {
      const data = error instanceof ConvexError ? (error.data as Partial<ErrorData>) : undefined;
      if (data?.code === "INVALID_INPUT" && (data.field === "name" || data.field === "description")) {
        setFieldErrors({ [data.field]: messageFor(error) });
        document.getElementById(`tool-${data.field}`)?.focus();
      } else {
        setFormError(messageFor(error));
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex min-h-full flex-col">
      <SheetHeader className="pr-14">
        <SheetTitle className="font-heading text-xl">{tool ? `Edit ${tool.name}` : "List a tool"}</SheetTitle>
        <SheetDescription>
          Signed-in neighbors see everything here. Visitors see only the name and category.
        </SheetDescription>
      </SheetHeader>

      <div className="grid gap-5 px-4">
        <TextField
          id="tool-name"
          label="Name"
          value={draft.name}
          max={NAME_MAX}
          error={fieldErrors.name}
          placeholder="Cordless drill"
          onChange={(value) => set("name", value)}
        />

        <div className="grid gap-2">
          <Label htmlFor="tool-category">Category</Label>
          <Select items={CATEGORY_ITEMS} value={draft.category} onValueChange={(v) => set("category", v as Category)}>
            <SelectTrigger id="tool-category" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CATEGORY_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="tool-condition">Condition</Label>
          <Select items={CONDITION_ITEMS} value={draft.condition} onValueChange={(v) => set("condition", v as Condition)}>
            <SelectTrigger id="tool-condition" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CONDITION_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <TextField
          id="tool-description"
          label="Description"
          hint="Optional. What comes with it, and anything a borrower should know."
          value={draft.description}
          max={DESCRIPTION_MAX}
          error={fieldErrors.description}
          multiline
          onChange={(value) => set("description", value)}
        />

        {formError ? (
          <p role="alert" className="text-sm text-danger">
            {formError}
          </p>
        ) : null}
      </div>

      <SheetFooter className="sm:flex-row sm:justify-end">
        <Button type="submit" pending={pending}>
          {tool ? (pending ? "Saving…" : "Save changes") : pending ? "Listing…" : "List tool"}
        </Button>
      </SheetFooter>
    </form>
  );
}

function TextField({
  id,
  label,
  hint,
  value,
  max,
  error,
  placeholder,
  multiline = false,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  max: number;
  error?: string;
  placeholder?: string;
  multiline?: boolean;
  onChange: (value: string) => void;
}) {
  const describedBy = [hint ? `${id}-hint` : null, `${id}-count`, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(" ");
  const props = {
    id,
    value,
    placeholder,
    maxLength: max,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
  };

  return (
    <div className="grid gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        <span id={`${id}-count`} className="text-[13px] text-muted-foreground tabular-nums">
          <span className="sr-only">Characters used: </span>
          {value.length}/{max}
        </span>
      </div>
      {multiline ? <Textarea rows={4} {...props} /> : <Input {...props} />}
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
