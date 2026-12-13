export type PackageManager = "npm" | "pnpm" | "yarn" | "bun";
export type Framework =
  | "next"
  | "vite"
  | "astro"
  | "nuxt"
  | "sveltekit"
  | "angular"
  | "react-scripts"
  | "gatsby"
  | "remix"
  | "custom";

type Manifest = {
  packageManager?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

const PORTS = new Set([3000, 4173, 4200, 4321, 5173, 6006, 8000, 8080]);

export function detectPackageManager(manifest: Manifest, lockfiles: string[] = []): PackageManager {
  const declared = manifest.packageManager?.split("@")[0];
  if (declared === "npm" || declared === "pnpm" || declared === "yarn" || declared === "bun") return declared;
  if (lockfiles.includes("pnpm-lock.yaml")) return "pnpm";
  if (lockfiles.includes("yarn.lock")) return "yarn";
  if (lockfiles.includes("bun.lock") || lockfiles.includes("bun.lockb")) return "bun";
  return "npm";
}

export function detectFramework(manifest: Manifest): Framework {
  const packages = { ...manifest.dependencies, ...manifest.devDependencies };
  if (packages.next) return "next";
  if (packages.nuxt) return "nuxt";
  if (packages.astro) return "astro";
  if (packages["@sveltejs/kit"]) return "sveltekit";
  if (packages["@angular/cli"] || packages["@angular/core"]) return "angular";
  if (packages["react-scripts"]) return "react-scripts";
  if (packages.gatsby) return "gatsby";
  if (packages["@remix-run/dev"] || packages["@remix-run/react"]) return "remix";
  if (packages.vite) return "vite";
  return "custom";
}

const DEFAULT_PORT: Record<Framework, number> = {
  next: 3000,
  vite: 5173,
  astro: 4321,
  nuxt: 3000,
  sveltekit: 5173,
  angular: 4200,
  "react-scripts": 3000,
  gatsby: 8000,
  remix: 3000,
  custom: 3000,
};

export function resolvePreviewPort(framework: Framework, script = ""): number {
  const match = script.match(/(?:--port(?:=|\s+)|-p\s+)(\d{2,5})/);
  const requested = match ? Number(match[1]) : DEFAULT_PORT[framework];
  return PORTS.has(requested) ? requested : DEFAULT_PORT[framework];
}

export function installCommand(manager: PackageManager): { cmd: string; args: string[] } {
  switch (manager) {
    case "pnpm":
      return { cmd: "corepack", args: ["pnpm", "install", "--ignore-scripts", "--no-frozen-lockfile"] };
    case "yarn":
      return { cmd: "corepack", args: ["yarn", "install", "--mode=skip-builds"] };
    case "bun":
      return { cmd: "npm", args: ["exec", "--yes", "--package=bun", "--", "bun", "install", "--ignore-scripts"] };
    default:
      return { cmd: "npm", args: ["install", "--ignore-scripts", "--no-audit", "--no-fund"] };
  }
}

export function previewCommand(
  manager: PackageManager,
  scriptName: string,
  framework: Framework,
  port: number,
): { cmd: string; args: string[]; env: Record<string, string> } {
  const flags =
    framework === "next"
      ? ["--hostname", "0.0.0.0", "--port", String(port)]
      : ["--host", "0.0.0.0", "--port", String(port)];
  const supportsHostFlags = framework !== "custom" && framework !== "react-scripts" && framework !== "gatsby";
  const forwarded = supportsHostFlags ? flags : [];
  const env = { HOST: "0.0.0.0", HOSTNAME: "0.0.0.0", PORT: String(port) };

  if (manager === "pnpm") return { cmd: "corepack", args: ["pnpm", "run", scriptName, ...(forwarded.length ? ["--", ...forwarded] : [])], env };
  if (manager === "yarn") return { cmd: "corepack", args: ["yarn", "run", scriptName, ...forwarded], env };
  if (manager === "bun") return { cmd: "npm", args: ["exec", "--yes", "--package=bun", "--", "bun", "run", scriptName, ...forwarded], env };
  return { cmd: "npm", args: ["run", scriptName, ...(forwarded.length ? ["--", ...forwarded] : [])], env };
}
