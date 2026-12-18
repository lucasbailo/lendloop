import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Takes over notifications whose n8n run claimed them and never completed
// (claims older than 15 minutes; see docs/ARCHITECTURE.md, "Event status").
crons.interval("requeue stale claims", { minutes: 10 }, internal.delivery.requeueStaleClaims, {});

export default crons;
