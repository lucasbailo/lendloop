import { clerkMiddleware } from "@clerk/nextjs/server";

/**
 * Pages that need a session. Add new signed-in pages here and under
 * src/app/(app)/. This only spares visitors a page they cannot use: Convex
 * checks the session again in every function.
 */
const SIGNED_IN_PATHS = ["/board", "/my-listings", "/requests", "/admin"];

function needsSession(pathname: string) {
  return SIGNED_IN_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export default clerkMiddleware(async (auth, request) => {
  if (!needsSession(request.nextUrl.pathname)) return;
  const { userId, redirectToSignIn } = await auth();
  // Visitors go to sign-in and come back to this page afterwards.
  if (!userId) return redirectToSignIn({ returnBackUrl: request.url });
});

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
