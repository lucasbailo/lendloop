import { clerkMiddleware } from "@clerk/nextjs/server";

// Makes the Clerk session available to the app. It protects no route by
// itself: signed-in pages check the session in src/app/(app)/layout.tsx, and
// Convex checks it again in every function.
export default clerkMiddleware();

export const config = {
  matcher: [
    // Skip Next.js internals and static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
    // Clerk's own endpoints
    "/__clerk/(.*)",
  ],
};
