/**
 * Tool categories. The ids are stored in Convex, so renaming one needs a
 * data migration; labels can change freely.
 */
export const CATEGORIES = [
  { id: "power_tools", label: "Power tools" },
  { id: "hand_tools", label: "Hand tools" },
  { id: "garden", label: "Garden" },
  { id: "ladders", label: "Ladders" },
  { id: "cleaning", label: "Cleaning" },
  { id: "camping", label: "Camping" },
  { id: "party_kitchen", label: "Party & kitchen" },
  { id: "other", label: "Other" },
] as const;

export type Category = (typeof CATEGORIES)[number]["id"];

export function categoryLabel(category: Category): string {
  return CATEGORIES.find((c) => c.id === category)?.label ?? "Other";
}
