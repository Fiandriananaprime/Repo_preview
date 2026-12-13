import { NextResponse } from "next/server";
import { readBoundedJson, readBoundedText } from "@/lib/read-bounded-json";
import { deleteUser, findUserByFacebookId, parseSignedRequest } from "@/lib/facebook";

export const runtime = "nodejs";

/**
 * Meta deauthorize callback.
 * Facebook calls this URL when a user removes the app, before the deletion callback.
 * We drop the Facebook link by deleting the linked account on request, and always answer 200.
 */
export async function POST(request: Request) {
  const secret = process.env.FACEBOOK_APP_SECRET;
  if (!secret) return NextResponse.json({ ok: true });

  let signedRequest = "";
  const contentType = request.headers.get("content-type") || "";
  try {
    if (contentType.includes("application/json")) {
      const parsed = await readBoundedJson<{ signed_request?: string }>(request, 8_192);
      if (!parsed.ok) return NextResponse.json({ error: "Invalid or oversized request body." }, { status: parsed.reason === "too_large" ? 413 : 400 });
      signedRequest = parsed.data.signed_request ?? "";
    } else if (contentType.includes("application/x-www-form-urlencoded")) {
      const parsed = await readBoundedText(request, 8_192);
      if (!parsed.ok) return NextResponse.json({ error: "Invalid or oversized request body." }, { status: parsed.reason === "too_large" ? 413 : 400 });
      signedRequest = new URLSearchParams(parsed.text).get("signed_request") ?? "";
    } else {
      return NextResponse.json({ error: "Unsupported request content type." }, { status: 415 });
    }
  } catch {
    return NextResponse.json({ ok: true });
  }

  const payload = signedRequest ? parseSignedRequest(signedRequest, secret) : null;
  if (payload?.user_id) {
    const lookup = await findUserByFacebookId(payload.user_id);
    if (lookup.status === "found") {
      await deleteUser(lookup.user.id).catch(() => false);
    }
  }

  return NextResponse.json({ ok: true });
}
