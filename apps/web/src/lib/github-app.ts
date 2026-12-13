import { createSign } from "node:crypto";

function base64url(value: string | Buffer) {
  return Buffer.from(value).toString("base64url");
}

function appConfiguration() {
  const appId = process.env.GITHUB_APP_ID;
  const privateKey = process.env.GITHUB_APP_PRIVATE_KEY?.replaceAll("\\n", "\n");
  if (!appId || !privateKey) throw new Error("GitHub App configuration is missing.");
  return { appId, privateKey };
}

export function createGithubAppJwt() {
  const { appId, privateKey } = appConfiguration();
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64url(JSON.stringify({ iat: now - 30, exp: now + 8 * 60, iss: appId }));
  const unsigned = `${header}.${payload}`;
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  signer.end();
  return `${unsigned}.${signer.sign(privateKey).toString("base64url")}`;
}

async function githubRequest<T>(url: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(init.headers ?? {}),
    },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`GitHub App API request failed (${response.status}).`);
  return response.json() as Promise<T>;
}

export async function verifyGithubInstallation(installationId: string) {
  const jwt = createGithubAppJwt();
  return githubRequest<{ id: number; account?: { login?: string; type?: string } }>(
    `https://api.github.com/app/installations/${encodeURIComponent(installationId)}`,
    { headers: { Authorization: `Bearer ${jwt}` } },
  );
}

export async function createGithubInstallationToken(installationId: string) {
  const jwt = createGithubAppJwt();
  const data = await githubRequest<{ token: string; expires_at: string }>(
    `https://api.github.com/app/installations/${encodeURIComponent(installationId)}/access_tokens`,
    { method: "POST", headers: { Authorization: `Bearer ${jwt}` } },
  );
  return data;
}

export async function getGithubInstallationToken(supabase: {
  from: (table: string) => {
    select: (columns: string) => {
      eq: (column: string, value: string) => {
        maybeSingle: () => Promise<{ data: { installation_id: string } | null; error: unknown }>;
      };
    };
  };
}, userId: string) {
  if (!process.env.GITHUB_APP_ID || !process.env.GITHUB_APP_PRIVATE_KEY) return null;
  const { data, error } = await supabase
    .from("github_app_installations")
    .select("installation_id")
    .eq("owner_id", userId)
    .maybeSingle();
  if (error || !data) return null;
  return createGithubInstallationToken(data.installation_id);
}
