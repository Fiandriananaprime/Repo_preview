export type PackageManager = "npm" | "pnpm" | "yarn" | "bun" | "pip";
export type RuntimeKind = "node" | "python";
export type RuntimeConfig = {
  kind: RuntimeKind;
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

function detectPackageManager(manifest: PackageManifest, files: Set<string>): Exclude<PackageManager, "pip"> {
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
  const match = script.match(/(?:--port(?:=|\s+)|-p\s+)(\d{2,5})/);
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
    case "yarn": {
      installCommand = "corepack";
      const yarnMajor = Number(manifest.packageManager?.match(/^yarn@(\d+)/)?.[1] ?? 1);
      const isBerry = files.has(".yarnrc.yml") || yarnMajor >= 2;
      installArgs = isBerry
        ? ["yarn", "install", "--mode=skip-builds", ...(files.has("yarn.lock") ? ["--immutable"] : [])]
        : ["yarn", "install", "--ignore-scripts", ...(files.has("yarn.lock") ? ["--frozen-lockfile"] : [])];
      break;
    }
    case "bun":
      installCommand = "npx";
      installArgs = ["--yes", "bun", "install", "--ignore-scripts", "--no-save"];
      break;
    default:
      installCommand = "npm";
      // --legacy-peer-deps keeps installs working when a dependency declares a
      // peer range that the project's newer package exceeds (for example
      // eslint 10 against plugins that stop at eslint 9).
      installArgs = files.has("package-lock.json")
        ? ["ci", "--ignore-scripts", "--no-audit", "--no-fund", "--legacy-peer-deps"]
        : ["install", "--ignore-scripts", "--no-audit", "--no-fund", "--legacy-peer-deps"];
  }

  const runCommand = packageManager === "npm" ? "npm" : packageManager === "pnpm" ? "corepack" : packageManager === "yarn" ? "corepack" : "npx";
  const runArgs = packageManager === "npm"
    ? ["run", script]
    : packageManager === "pnpm"
      ? ["pnpm", "run", script]
      : packageManager === "yarn"
        ? ["yarn", "run", script]
        : ["--yes", "bun", "run", script];

  const frameworkFlags = framework === "next"
    ? ["--hostname", "0.0.0.0", "--port", String(port)]
    : ["--host", "0.0.0.0", "--port", String(port)];
  if (["next", "vite", "astro", "@angular/cli", "nuxt", "@sveltejs/kit", "remix"].includes(framework)) {
    runArgs.push(...(packageManager === "yarn" || packageManager === "bun" ? frameworkFlags : ["--", ...frameworkFlags]));
  }

  return { kind: "node", framework, packageManager, script, port, installCommand, installArgs, runCommand, runArgs };
}

function pythonDependencyNames(requirements: string, pyproject: string) {
  const source = `${requirements}\n${pyproject}`.toLowerCase();
  const names = new Set<string>();
  for (const name of ["fastapi", "uvicorn", "flask", "django"]) {
    const expression = new RegExp(`(^|[^a-z0-9_-])${name}([^a-z0-9_-]|$)`, "m");
    if (expression.test(source)) names.add(name);
  }
  return names;
}

export function detectPythonRuntime(
  requirementsText: string,
  pyprojectText: string,
  fileNames: string[],
): RuntimeConfig | null {
  const files = new Set(fileNames);
  const pythonFiles = [...files].filter((name) => name.endsWith(".py"));
  const deps = pythonDependencyNames(requirementsText, pyprojectText);
  const hasFastApi = deps.has("fastapi");
  const hasFlask = deps.has("flask");
  const hasDjango = deps.has("django");
  const hasRequirements = files.has("requirements.txt");
  const isPythonProject = hasRequirements || files.has("pyproject.toml") || files.has("manage.py") || files.has("index.html") || pythonFiles.length > 0;
  if (!isPythonProject) return null;

  let framework: string;
  let script: string;
  const port = 8000;
  let runArgs: string[];
  const python = "/tmp/repo-preview-venv/bin/python";

  if (files.has("manage.py") || hasDjango) {
    if (!files.has("manage.py")) return null;
    framework = "django";
    script = "manage.py";
    runArgs = ["manage.py", "runserver", "0.0.0.0:8000"];
  } else if (hasFastApi) {
    const entry = ["app/main.py", "main.py", "app.py", "src/main.py"].find((name) => files.has(name));
    if (!entry) return null;
    framework = "fastapi";
    script = entry;
    const modulePath = entry.replace(/\.py$/, "").replaceAll("/", ".");
    runArgs = ["-m", "uvicorn", `${modulePath}:app`, "--host", "0.0.0.0", "--port", String(port)];
  } else if (hasFlask) {
    const entry = ["app.py", "wsgi.py", "src/app.py", "application.py"].find((name) => files.has(name));
    if (!entry) return null;
    framework = "flask";
    script = entry;
    const modulePath = entry.replace(/\.py$/, "").replaceAll("/", ".");
    runArgs = ["-m", "flask", "--app", modulePath, "run", "--host", "0.0.0.0", "--port", String(port)];
  } else {
    const entry = ["main.py", "app.py", "server.py"].find((name) => files.has(name));
    if (entry) {
      framework = "python-script";
      script = entry;
      runArgs = [entry];
    } else if (files.has("index.html")) {
      framework = "python-static";
      script = "index.html";
      runArgs = ["-m", "http.server", String(port), "--bind", "0.0.0.0"];
    } else {
      return null;
    }
  }

  const canInstallProject = files.has("pyproject.toml")
    && (pyprojectText.includes("[project]") || files.has("setup.py"));
  const projectDependenciesInstalled = hasRequirements || canInstallProject;
  const packages: string[] = [];
  if (hasFastApi) {
    if (!projectDependenciesInstalled) packages.push("fastapi");
    if (!deps.has("uvicorn")) packages.push("uvicorn");
  }
  if (hasFlask && !projectDependenciesInstalled) packages.push("flask");
  if ((hasDjango || files.has("manage.py")) && (!projectDependenciesInstalled || !deps.has("django"))) {
    packages.push("django");
  }

  const installSteps = ["python3 -m venv /tmp/repo-preview-venv"];
  if (hasRequirements) {
    installSteps.push(`${python} -m pip install --disable-pip-version-check --no-input -r requirements.txt`);
  } else if (canInstallProject) {
    installSteps.push(`${python} -m pip install --disable-pip-version-check --no-input .`);
  }
  if (packages.length) {
    installSteps.push(`${python} -m pip install --disable-pip-version-check --no-input ${packages.join(" ")}`);
  }

  return {
    kind: "python",
    framework,
    packageManager: "pip",
    script,
    port,
    installCommand: "bash",
    installArgs: ["-lc", installSteps.join(" && ")],
    runCommand: python,
    runArgs,
  };
}

export function detectRuntime(input: {
  packageJson: string;
  requirementsText: string;
  pyprojectText: string;
  fileNames: string[];
}): RuntimeConfig | null {
  const node = input.packageJson ? detectNodeRuntime(input.packageJson, input.fileNames) : null;
  if (node) return node;
  return detectPythonRuntime(input.requirementsText, input.pyprojectText, input.fileNames);
}
