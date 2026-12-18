import { CATEGORIES, CONDITIONS, type Category, type Condition } from "../../convex/lib/catalog";

export { CATEGORIES, CONDITIONS, type Category, type Condition };

export function isCategory(value: string | null | undefined): value is Category {
  return CATEGORIES.some((c) => c.id === value);
}

export function categoryLabel(category: Category): string {
  return CATEGORIES.find((c) => c.id === category)?.label ?? "Other";
}

export function conditionLabel(condition: Condition): string {
  return CONDITIONS.find((c) => c.id === condition)?.label ?? condition;
}
