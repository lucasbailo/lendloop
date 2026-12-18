import { v } from "convex/values";

/**
 * Tool categories and conditions. The ids are stored in Convex, so renaming
 * one needs a data migration; labels can change freely. The UI imports these
 * too, so both sides validate against the same list.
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

export const CONDITIONS = [
  { id: "like_new", label: "Like new" },
  { id: "good", label: "Good" },
  { id: "fair", label: "Fair" },
  { id: "worn", label: "Worn but works" },
] as const;

export type Category = (typeof CATEGORIES)[number]["id"];
export type Condition = (typeof CONDITIONS)[number]["id"];

const [firstCategory, ...otherCategories] = CATEGORIES.map((c) => v.literal(c.id));
export const category = v.union(firstCategory, ...otherCategories);

const [firstCondition, ...otherConditions] = CONDITIONS.map((c) => v.literal(c.id));
export const condition = v.union(firstCondition, ...otherConditions);

export const NAME_MAX = 60;
export const DESCRIPTION_MAX = 500;
