import type { AuthConfig } from "convex/server";
import { env } from "./_generated/server";

// Convex accepts tokens issued by this Clerk instance for the "convex" audience.
export default {
  providers: [
    {
      domain: env.CLERK_JWT_ISSUER_DOMAIN,
      applicationID: "convex",
    },
  ],
} satisfies AuthConfig;
