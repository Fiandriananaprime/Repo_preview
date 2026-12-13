export function parseGitHubRepositoryUrl(value: unknown) {
  if (typeof value !== "string" || value.length > 300) return null;

  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.hostname.toLowerCase() !== "github.com" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) return null;

    const parts = url.pathname.split("/").filter(Boolean);
    if (parts.length !== 2) return null;

    const [owner, rawRepository] = parts;
    const repository = rawRepository.replace(/\.git$/i, "");
    if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(owner)) return null;
    if (!/^[A-Za-z0-9_.-]{1,100}$/.test(repository)) return null;

    return {
      owner,
      repository,
      cloneUrl: `https://github.com/${owner}/${repository}.git`,
      repositoryUrl: `https://github.com/${owner}/${repository}`,
    };
  } catch {
    return null;
  }
}

export function safeProjectPath(value: unknown) {
  if (typeof value !== "string" || value.length < 1 || value.length > 500 || value.includes("\\0")) return null;

  const normalized = value.replaceAll("\\", "/").replace(/^\.\//, "");
  if (!normalized || normalized.startsWith("/") || /^[A-Za-z]:/.test(normalized)) return null;

  const parts = normalized.split("/");
  if (parts.some((part) => !part || part === "." || part === "..")) return null;
  if (parts.some((part) => part === ".git" || part === "node_modules")) return null;

  return parts.join("/");
}

export function isPathInsideProject(root: string, candidate: string) {
  const normalizedRoot = root.replace(/\\/g, "/").replace(/\/$/, "");
  const normalizedCandidate = candidate.replace(/\\/g, "/");
  return normalizedCandidate === normalizedRoot || normalizedCandidate.startsWith(`${normalizedRoot}/`);
}
