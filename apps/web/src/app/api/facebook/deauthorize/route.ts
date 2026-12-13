import { NextResponse } from "next/server";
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
      const body = (await request.json()) as { signed_request?: string };
      signedRequest = body.signed_request ?? "";
    } else {
      const form = await request.formData();
      signedRequest = String(form.get("signed_request") ?? "");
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
