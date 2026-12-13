import { Sandbox } from "@vercel/sandbox";

export const SANDBOX_CWD = "/vercel/sandbox";
export const PREVIEW_PORT = 3000;
export const PREVIEW_PORTS = [3000, 4173, 4200, 4321, 5173, 6006, 8000, 8080] as const;
export const SANDBOX_TIMEOUT_MS = 30 * 60 * 1000;

export function sandboxName(projectId: string) {
  return `rp-${projectId.replaceAll("-", "").slice(0, 24)}`;
}

export async function getProjectSandbox(projectId: string) {
  return Sandbox.get({ name: sandboxName(projectId) });
}

export const repositoryNetworkPolicy = {
  allow: [
    "github.com",
    "*.github.com",
    "*.githubusercontent.com",
    "codeload.github.com",
    "registry.npmjs.org",
    "*.npmjs.org",
    "registry.yarnpkg.com",
    "*.yarnpkg.com",
    "nodejs.org",
    "*.nodejs.org",
  ],
};
