import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";
import type { Category, Condition } from "./lib/catalog";
import { communityToday } from "./lib/community";
import { addDays } from "./lib/today";

/**
 * Demo neighbors. Their token identifiers start with "seed|", which no Clerk
 * token can produce, so nobody can sign in as them. Emails use example.com,
 * which is reserved and never delivers.
 */
const NEIGHBORS = [
  { key: "ana", displayName: "Ana Souza", trustedLender: true },
  { key: "bruno", displayName: "Bruno Lima", trustedLender: false },
  { key: "carla", displayName: "Carla Mendes", trustedLender: true },
  { key: "diego", displayName: "Diego Rocha", trustedLender: false },
  { key: "eduarda", displayName: "Eduarda Alves", trustedLender: false },
] as const;

type NeighborKey = (typeof NEIGHBORS)[number]["key"];

const TOOLS: {
  key: string;
  owner: NeighborKey;
  name: string;
  category: Category;
  condition: Condition;
  description: string;
}[] = [
  { key: "drill", owner: "ana", name: "Cordless drill", category: "power_tools", condition: "good", description: "18V with two batteries, a charger, and a box of wood and masonry bits." },
  { key: "sander", owner: "bruno", name: "Orbital sander", category: "power_tools", condition: "like_new", description: "Bring your own sandpaper, 125 mm hook and loop." },
  { key: "saw", owner: "diego", name: "Circular saw", category: "power_tools", condition: "fair", description: "Cuts straight, but the guard sticks a little. Blade is sharp." },
  { key: "hammer", owner: "carla", name: "Claw hammer", category: "hand_tools", condition: "worn", description: "Old but solid." },
  { key: "sockets", owner: "eduarda", name: "Socket set, 40 pieces", category: "hand_tools", condition: "good", description: "Metric, 1/4 and 3/8 drive, in a case. Please count the sockets when you return it." },
  { key: "clamps", owner: "bruno", name: "Bar clamps, set of four", category: "hand_tools", condition: "good", description: "30 cm and 60 cm, two of each." },
  { key: "shovel", owner: "carla", name: "Garden shovel", category: "garden", condition: "good", description: "" },
  { key: "hedge", owner: "ana", name: "Electric hedge trimmer", category: "garden", condition: "fair", description: "Needs an extension cord. I can lend one too." },
  { key: "wheelbarrow", owner: "diego", name: "Wheelbarrow", category: "garden", condition: "worn", description: "The tire holds air for about a day. Pump included." },
  { key: "ladder", owner: "ana", name: "Extension ladder, 6 m", category: "ladders", condition: "good", description: "Aluminum. Heavy for one person, so plan to carry it with a friend." },
  { key: "stepladder", owner: "eduarda", name: "Stepladder, 5 steps", category: "ladders", condition: "like_new", description: "" },
  { key: "washer", owner: "carla", name: "Pressure washer", category: "cleaning", condition: "good", description: "Great for patios and bikes. Hose and two nozzles included." },
  { key: "vacuum", owner: "bruno", name: "Wet and dry vacuum", category: "cleaning", condition: "fair", description: "20 L tank. Empty it before you bring it back, please." },
  { key: "tent", owner: "diego", name: "Four-person tent", category: "camping", condition: "good", description: "Sets up in ten minutes. Comes with stakes and a footprint." },
  { key: "stove", owner: "eduarda", name: "Camping stove", category: "camping", condition: "good", description: "Single burner. Gas canister not included." },
  { key: "table", owner: "ana", name: "Folding table", category: "party_kitchen", condition: "good", description: "Seats eight. Fits in a hatchback with the seats down." },
  { key: "mixer", owner: "carla", name: "Stand mixer", category: "party_kitchen", condition: "like_new", description: "With the dough hook, whisk, and paddle." },
  { key: "dolly", owner: "bruno", name: "Moving dolly", category: "other", condition: "good", description: "Holds up to 150 kg. Straps included." },
];

export const demo = internalMutation({
  args: {},
  returns: v.object({ created: v.boolean(), users: v.number(), tools: v.number(), loans: v.number() }),
  handler: async (ctx) => {
    const marker = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", "seed|ana"))
      .unique();
    if (marker !== null) return { created: false, users: 0, tools: 0, loans: 0 };

    const users = {} as Record<NeighborKey, Id<"users">>;
    for (const n of NEIGHBORS) {
      users[n.key] = await ctx.db.insert("users", {
        tokenIdentifier: `seed|${n.key}`,
        displayName: n.displayName,
        email: `${n.key}@example.com`,
        role: "user",
        trustedLender: n.trustedLender,
      });
    }

    const tools: Record<string, Id<"tools">> = {};
    for (const { key, owner, ...tool } of TOOLS) {
      tools[key] = await ctx.db.insert("tools", { ownerId: users[owner], ...tool });
    }

    // Loans relative to today, so every state shows on the board whenever this
    // runs. They are written directly, with no ledger events: demo history
    // should not send anyone a notification.
    const today = communityToday();
    const loans = [
      // On loan: Bruno has Ana's ladder until the day after tomorrow.
      { tool: "ladder", owner: "ana", borrower: "bruno", start: -1, end: 2, status: "approved" },
      // Overdue: Diego should have returned Carla's pressure washer two days ago.
      { tool: "washer", owner: "carla", borrower: "diego", start: -5, end: -2, status: "approved" },
      // On loan: Eduarda is camping with Diego's tent through the weekend.
      { tool: "tent", owner: "diego", borrower: "eduarda", start: 0, end: 4, status: "approved" },
      // Waiting for Ana: Eduarda asks for the drill next week.
      { tool: "drill", owner: "ana", borrower: "eduarda", start: 7, end: 8, status: "pending" },
      // History: Carla borrowed Bruno's sander last month.
      { tool: "sander", owner: "bruno", borrower: "carla", start: -30, end: -28, status: "returned" },
    ] as const;
    for (const loan of loans) {
      await ctx.db.insert("loans", {
        toolId: tools[loan.tool],
        ownerId: users[loan.owner],
        borrowerId: users[loan.borrower],
        startDate: addDays(today, loan.start),
        endDate: addDays(today, loan.end),
        status: loan.status,
      });
    }

    return { created: true, users: NEIGHBORS.length, tools: TOOLS.length, loans: loans.length };
  },
});
