import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

// Optimistic check: only looks for a session cookie so logged-out visitors are
// sent to /sign-in quickly. Real session validation still happens in the layouts.
export function proxy(request: NextRequest) {
    const sessionCookie = getSessionCookie(request);

    if (!sessionCookie) {
        return NextResponse.redirect(new URL("/sign-in", request.url));
    }

    return NextResponse.next();
}

export const config = {
    matcher: [
        // Skip: API routes (Inngest needs to be public), Next internals,
        // the auth pages, and any file with an extension (images, icons, fonts...)
        "/((?!api|_next/static|_next/image|sign-in|sign-up|.*\\..*).*)",
    ],
};