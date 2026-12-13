import { NextResponse } from "next/server";
import { readBoundedJson, readBoundedText } from "@/lib/read-bounded-json";
import { confirmationCode, deleteUser, findUserByFacebookId, parseSignedRequest, siteBase } from "@/lib/facebook";

export const runtime = "nodejs";

/**
 * Meta data deletion callback.
 * Facebook calls this URL when a user removes the app from their account.
 * The response must contain a status URL and a confirmation code.
 */
export async function POST(request: Request) {
  const secret = process.env.FACEBOOK_APP_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "Data deletion is not configured." }, { status: 500 });
  }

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
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const payload = signedRequest ? parseSignedRequest(signedRequest, secret) : null;
  if (!payload) {
    return NextResponse.json({ error: "Invalid signed_request." }, { status: 400 });
  }

  const code = confirmationCode();
  const statusUrl = `${siteBase()}/data-deletion?code=${code}`;

  if (!payload.user_id) {
    // No linked Facebook account: nothing is stored for this user.
    return NextResponse.json({ url: statusUrl, confirmation_code: code });
  }

  const lookup = await findUserByFacebookId(payload.user_id);
  if (lookup.status === "unconfigured") {
    return NextResponse.json({ error: "Deletion backend is not configured." }, { status: 500 });
  }
  if (lookup.status === "error") {
    return NextResponse.json({ error: "Could not look up the account." }, { status: 502 });
  }
  if (lookup.status === "found") {
    const deleted = await deleteUser(lookup.user.id);
    if (!deleted) {
      return NextResponse.json({ error: "Could not delete the account." }, { status: 502 });
    }
  }

  return NextResponse.json({ url: statusUrl, confirmation_code: code });
}
