import { createHmac, timingSafeEqual, randomUUID } from "node:crypto";

export function siteBase() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://repo-preview.vercel.app").replace(/\/$/, "");
}

/** Verify a Facebook `signed_request` and return its payload, or null when the signature is wrong. */
export function parseSignedRequest(signedRequest: string, secret: string) {
  const parts = signedRequest.split(".");
  if (parts.length !== 2) return null;
  const [encodedSignature, encodedPayload] = parts;
  const expected = createHmac("sha256", secret).update(encodedPayload).digest();
  const given = Buffer.from(encodedSignature.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    return JSON.parse(Buffer.from(encodedPayload.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8")) as {
      user_id?: string;
      algorithm?: string;
      issued_at?: number;
    };
  } catch {
    return null;
  }
}

export function confirmationCode() {
  return randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase();
}

function adminHeaders() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return null;
  return { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
}

type AdminUser = {
  id: string;
  email?: string;
  identities?: { provider?: string; id?: string; provider_id?: string; identity_id?: string }[];
};

/** Find the Supabase user linked to a Facebook account id, page by page. */
export async function findUserByFacebookId(facebookId: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const headers = adminHeaders();
  if (!url || !headers) return { status: "unconfigured" as const };

  for (let page = 1; page <= 20; page += 1) {
    const response = await fetch(`${url}/auth/v1/admin/users?page=${page}&per_page=200`, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) return { status: "error" as const };
    const body = (await response.json()) as { users?: AdminUser[] } | AdminUser[];
    const users = Array.isArray(body) ? body : body.users ?? [];
    if (users.length === 0) break;
    const match = users.find((user) =>
      user.identities?.some((identity) => identity.provider === "facebook" && (identity.id === facebookId || identity.provider_id === facebookId))
    );
    if (match) return { status: "found" as const, user: match };
  }
  return { status: "not_found" as const };
}

export async function deleteUser(userId: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const headers = adminHeaders();
  if (!url || !headers) return false;
  const response = await fetch(`${url}/auth/v1/admin/users/${userId}`, {
    method: "DELETE",
    headers,
    signal: AbortSignal.timeout(15_000),
  });
  return response.ok;
}
