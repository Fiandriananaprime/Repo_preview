export type RepoRef = { owner: string; name: string };

export function parseRepoUrl(value: string): RepoRef | null {
  const normalized = value
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\.git$/i, "")
    .replace(/\/$/, "");
  const parts = normalized.split("/");
  if (parts.length < 3) return null;
  if (parts[0].toLowerCase() !== "github.com") return null;
  const owner = parts[1]?.trim();
  const name = parts[2]?.trim();
  if (!owner || !name) return null;
  if (!/^[\w.-]+$/.test(owner) || !/^[\w.-]+$/.test(name)) return null;
  return { owner, name };
}
