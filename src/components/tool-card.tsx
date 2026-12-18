import { ShieldCheckIcon } from "lucide-react";
import Link from "next/link";
import { SilhouettePath } from "@/components/tool-silhouette";
import type { ToolStatus } from "@/components/status-badge";
import { categoryLabel, type Category } from "@/lib/categories";
import { describeDue, formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

type ToolCardProps = {
  name: string;
  category: Category;
  status: ToolStatus;
  /** The current loan's end date, for tools on loan or overdue. */
  returnDate?: string;
  /** Today in the community time zone, from the server. Needed for "2 days overdue". */
  today?: string;
  ownerName?: string;
  trustedLender?: boolean;
  /** Makes the whole tile a link. */
  href?: string;
  /** Makes the whole tile a button, such as one that opens "Ask to borrow". */
  onSelect?: () => void;
};

// Stretches the tile's link or button over the whole tile.
const STRETCHED = "text-left outline-none after:absolute after:inset-0 hover:underline hover:underline-offset-4";

function statusText({ status, returnDate, today }: ToolCardProps): string {
  if (status === "available") return "Available";
  if (status === "overdue") {
    return returnDate && today ? describeDue(returnDate, today) : "Overdue";
  }
  return returnDate ? `On loan until ${formatDate(returnDate)}` : "On loan";
}

/**
 * A tool on the shadow board. Available tools hang as a solid silhouette; on
 * loan, only the painted outline remains; overdue adds an orange tag.
 */
export function ToolCard(props: ToolCardProps) {
  const { name, category, status, ownerName, trustedLender, href, onSelect } = props;
  const hung = status === "available";

  return (
    <article
      data-status={status}
      className="group relative flex h-full flex-col gap-1 outline-offset-4 outline-focus-on-board has-[a:focus-visible]:outline-3 has-[button:focus-visible]:outline-3"
    >
      <div className="flex aspect-square items-center justify-center">
        <div className="relative size-[72%]">
        <svg
          viewBox="0 0 96 96"
          aria-hidden
          focusable="false"
          className="size-full overflow-visible text-on-board"
        >
          {/* The painted outline stays on the board while the tool is away. */}
          <SilhouettePath
            category={category}
            variant="outline"
            className={cn(
              "transition-opacity duration-200 motion-reduce:transition-none",
              hung ? "opacity-0" : "opacity-75",
            )}
          />
          {/* The tool itself lifts off and settles back when its status changes. */}
          <SilhouettePath
            category={category}
            variant="hung"
            className={cn(
              "origin-center transition-[opacity,transform] duration-200 ease-out [transform-box:fill-box] motion-reduce:transition-none",
              hung ? "translate-y-0 opacity-100" : "-translate-y-2 scale-105 opacity-0",
            )}
          />
        </svg>
        {status === "overdue" ? <OverdueTag /> : null}
        </div>
      </div>

      <h3 className="font-heading text-lg leading-tight font-semibold break-words text-on-board">
        {href ? (
          <Link href={href} className={STRETCHED}>
            {name}
          </Link>
        ) : onSelect ? (
          <button type="button" onClick={onSelect} className={cn(STRETCHED, "cursor-pointer")}>
            {name}
          </button>
        ) : (
          name
        )}
      </h3>
      <p className="text-sm text-on-board/85 tabular-nums">
        <span className="sr-only">{categoryLabel(category)}. </span>
        {statusText(props)}
      </p>
      {ownerName ? (
        <p className="flex items-center gap-1 text-sm text-on-board/85">
          <span className="truncate">{ownerName}</span>
          {trustedLender ? <TrustedLenderMark /> : null}
        </p>
      ) : null}
    </article>
  );
}

/** The orange tag tied to an overdue tool's outline. Decorative: the text says "overdue" too. */
function OverdueTag() {
  return (
    <span
      aria-hidden
      className="absolute top-0 -right-2 flex rotate-6 items-center gap-1 rounded-sm bg-tag py-0.5 pr-2 pl-1.5 text-[13px] leading-5 font-semibold text-on-tag shadow-sm"
    >
      <span className="size-1.5 rounded-full bg-board" />
      Overdue
    </span>
  );
}

export function TrustedLenderMark() {
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5 font-medium text-on-board">
      <ShieldCheckIcon className="size-3.5" aria-hidden />
      Trusted lender
    </span>
  );
}
