export type PackageManager = "npm" | "pnpm" | "yarn" | "bun";
export type RuntimeConfig = {
  framework: string;
  packageManager: PackageManager;
  script: string;
  port: number;
  installCommand: string;
  installArgs: string[];
  runCommand: string;
  runArgs: string[];
};

type PackageManifest = {
  scripts?: Record<string, unknown>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  packageManager?: string;
};

const EXPOSED_PORTS = new Set([3000, 4173, 4200, 4321, 5000, 5173, 8000, 8080]);

const DEFAULT_PORTS: Record<string, number> = {
  next: 3000,
  nuxt: 3000,
  remix: 3000,
  "react-scripts": 3000,
  vite: 5173,
  astro: 4321,
  angular: 4200,
  svelte: 5173,
};

function detectPackageManager(manifest: PackageManifest, files: Set<string>): PackageManager {
  const declared = manifest.packageManager?.split("@")[0];
  if (declared === "pnpm" || declared === "yarn" || declared === "bun" || declared === "npm") return declared;
  if (files.has("pnpm-lock.yaml")) return "pnpm";
  if (files.has("yarn.lock")) return "yarn";
  if (files.has("bun.lock") || files.has("bun.lockb")) return "bun";
  return "npm";
}

function detectFramework(manifest: PackageManifest): string {
  const dependencies = { ...manifest.dependencies, ...manifest.devDependencies };
  return ["next", "nuxt", "astro", "vite", "@angular/cli", "react-scripts", "@sveltejs/kit", "remix"]
    .find((name) => Boolean(dependencies[name])) ?? "node";
}

function detectPort(script: string, framework: string, scriptName: string): number {
  const match = script.match(/(?:--port(?:=|\\s+)|-p\\s+)(\\d{2,5})/);
  if (match) {
    const port = Number(match[1]);
    if (EXPOSED_PORTS.has(port)) return port;
  }
  if (framework === "vite" && scriptName === "preview") return 4173;
  return DEFAULT_PORTS[framework] ?? 3000;
}

export function detectNodeRuntime(packageJson: string, fileNames: string[]): RuntimeConfig | null {
  let manifest: PackageManifest;
  try {
    manifest = JSON.parse(packageJson) as PackageManifest;
  } catch {
    return null;
  }

  const files = new Set(fileNames);
  const packageManager = detectPackageManager(manifest, files);
  const framework = detectFramework(manifest);
  const scripts = manifest.scripts ?? {};
  const script = ["dev", "preview", "start"].find((name) => typeof scripts[name] === "string");
  if (!script) return null;

  const scriptValue = scripts[script] as string;
  const port = detectPort(scriptValue, framework, script);
  let installCommand: string;
  let installArgs: string[];
  switch (packageManager) {
    case "pnpm":
      installCommand = "corepack";
      installArgs = ["pnpm", "install", "--ignore-scripts", ...(files.has("pnpm-lock.yaml") ? ["--frozen-lockfile"] : [])];
      break;
    case "yarn":
      installCommand = "corepack";
      installArgs = ["yarn", "install", "--ignore-scripts"];
      if (files.has(".yarnrc.yml") && files.has("yarn.lock")) installArgs.push("--immutable");
      else if (files.has("yarn.lock")) installArgs.push("--frozen-lockfile");
      break;
    case "bun":
      installCommand = "npx";
      installArgs = ["--yes", "bun", "install", "--ignore-scripts", "--no-save"];
      break;
    default:
      installCommand = "npm";
      installArgs = files.has("package-lock.json")
        ? ["ci", "--ignore-scripts", "--no-audit", "--no-fund"]
        : ["install", "--ignore-scripts", "--no-audit", "--no-fund"];
  }

  const runCommand = packageManager === "npm" ? "npm" : packageManager === "pnpm" ? "corepack" : packageManager === "yarn" ? "corepack" : "npx";
  const runArgs = packageManager === "npm"
    ? ["run", script]
    : packageManager === "pnpm"
      ? ["pnpm", "run", script]
      : packageManager === "yarn"
        ? ["yarn", "run", script]
        : ["--yes", "bun", "run", script];

  if (framework === "next") runArgs.push("--", "--hostname", "0.0.0.0", "--port", String(port));
  else if (["vite", "astro", "@angular/cli", "nuxt", "@sveltejs/kit", "remix"].includes(framework)) {
    runArgs.push("--", "--host", "0.0.0.0", "--port", String(port));
  }

  return { framework, packageManager, script, port, installCommand, installArgs, runCommand, runArgs };
}
