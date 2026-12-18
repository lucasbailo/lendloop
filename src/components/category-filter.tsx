"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CATEGORIES, type Category } from "@/lib/categories";
import { cn } from "@/lib/utils";

const ALL = "all";
const OPTIONS = [{ value: ALL, label: "All tools" }, ...CATEGORIES.map((c) => ({ value: c.id, label: c.label }))];

function hrefFor(value: string) {
  return value === ALL ? "/board" : `/board?category=${value}`;
}

/**
 * Filters the board by category. The choice lives in the URL, so it survives a
 * reload and can be shared. Links on wider screens, a select on phones.
 */
export function CategoryFilter({ current }: { current: Category | undefined }) {
  const router = useRouter();
  const selected = current ?? ALL;

  return (
    <>
      <nav aria-label="Filter by category" className="hidden sm:block">
        <ul role="list" className="flex flex-wrap gap-2">
          {OPTIONS.map(({ value, label }) => (
            <li key={value}>
              <Link
                href={hrefFor(value)}
                scroll={false}
                aria-current={value === selected ? "page" : undefined}
                className={cn(
                  "inline-flex h-11 items-center rounded-lg border border-line px-4 font-medium transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none",
                  "aria-[current=page]:border-transparent aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground",
                )}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="sm:hidden">
        <label htmlFor="category-filter" className="mb-2 block text-sm font-medium">
          Category
        </label>
        <Select
          items={OPTIONS}
          value={selected}
          onValueChange={(value) => router.replace(hrefFor(String(value)), { scroll: false })}
        >
          <SelectTrigger id="category-filter" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {OPTIONS.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}
