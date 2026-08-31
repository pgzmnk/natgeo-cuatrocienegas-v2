import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { timingSafeEqual } from "node:crypto";

/**
 * Purges the Prismic cache. Called by the Prismic webhook on publish.
 *
 * This endpoint used to accept a bare unauthenticated POST from anyone. Once
 * the domain is public that is a free cache-purge button: repeated calls force
 * every page to re-fetch from Prismic on the next request, which is both a
 * traffic amplifier against our own CMS quota and a trivial way to make the
 * site slow for everyone.
 *
 * It now requires a shared secret, supplied either as an `x-revalidate-secret`
 * header or as the `secret` field of the JSON body — the latter because that is
 * the field Prismic's own webhook configuration sends.
 *
 * It fails CLOSED. If REVALIDATE_SECRET is not configured the route returns 503
 * and purges nothing, rather than falling back to the old open behaviour. A
 * misconfigured deploy should stop revalidating, not stop being protected.
 */

function safeEqual(a: string, b: string): boolean {
    const x = Buffer.from(a);
    const y = Buffer.from(b);
    // timingSafeEqual throws on length mismatch, and the length itself is not a
    // secret worth protecting here — but compare anyway so early return does not
    // leak via timing on equal-length inputs.
    if (x.length !== y.length) return false;
    return timingSafeEqual(x, y);
}

export async function POST(request: NextRequest) {
    const expected = process.env.REVALIDATE_SECRET;

    if (!expected) {
        console.error("[revalidate] REVALIDATE_SECRET is not set — refusing to revalidate.");
        return NextResponse.json(
            { revalidated: false, error: "Revalidation is not configured." },
            { status: 503 },
        );
    }

    let provided = request.headers.get("x-revalidate-secret") ?? "";

    if (!provided) {
        // Prismic posts its configured secret in the body.
        try {
            const body = await request.json();
            if (body && typeof body.secret === "string") provided = body.secret;
        } catch {
            // No body, or not JSON. Falls through to the 401 below.
        }
    }

    if (!provided || !safeEqual(provided, expected)) {
        return NextResponse.json({ revalidated: false }, { status: 401 });
    }

    revalidateTag("prismic", "max");

    return NextResponse.json({ revalidated: true, now: Date.now() });
}
