import { describe, expect, it } from "vitest";
import { detectNodeRuntime, detectPythonRuntime, detectRuntime } from "./runtime";

describe("detectNodeRuntime", () => {
  it("detects Next.js with npm ci and port 3000", () => {
    const result = detectNodeRuntime(
      JSON.stringify({ scripts: { dev: "next dev" }, dependencies: { next: "16.0.0" } }),
      ["package.json", "package-lock.json"],
    );
    expect(result).toMatchObject({ framework: "next", packageManager: "npm", script: "dev", port: 3000 });
    expect(result?.installArgs[0]).toBe("ci");
    expect(result?.runArgs).toContain("--hostname");
  });

  it("detects pnpm and the Vite development port", () => {
    const result = detectNodeRuntime(
      JSON.stringify({ scripts: { dev: "vite" }, devDependencies: { vite: "^7" } }),
      ["package.json", "pnpm-lock.yaml"],
    );
    expect(result).toMatchObject({ packageManager: "pnpm", framework: "vite", port: 5173 });
    expect(result?.installCommand).toBe("corepack");
  });

  it("uses the exposed Vite preview port for preview scripts", () => {
    const result = detectNodeRuntime(
      JSON.stringify({ scripts: { preview: "vite preview" }, dependencies: { vite: "^7" } }),
      ["package.json", "yarn.lock"],
    );
    expect(result).toMatchObject({ packageManager: "yarn", framework: "vite", port: 4173 });
    expect(result?.installArgs).toEqual(["yarn", "install", "--ignore-scripts", "--frozen-lockfile"]);
  });

  it("ignores custom ports that the Sandbox did not expose", () => {
    const result = detectNodeRuntime(
      JSON.stringify({ scripts: { dev: "astro dev --port 4322" }, dependencies: { astro: "^5" } }),
      ["package.json", ".yarnrc.yml", "yarn.lock"],
    );
    expect(result).toMatchObject({ framework: "astro", port: 4321 });
    expect(result?.installArgs).toEqual(["yarn", "install", "--mode=skip-builds", "--immutable"]);
  });

  it("accepts an explicit port when it is exposed", () => {
    const result = detectNodeRuntime(
      JSON.stringify({ scripts: { dev: "vite --port 8080" }, dependencies: { vite: "^7" } }),
      ["package.json"],
    );
    expect(result?.port).toBe(8080);
  });

  it("rejects malformed manifests and missing start scripts", () => {
    expect(detectNodeRuntime("{", [])).toBeNull();
    expect(detectNodeRuntime(JSON.stringify({ dependencies: { vite: "^7" } }), [])).toBeNull();
  });

  it("uses Yarn Berry install flags from packageManager metadata", () => {
    const result = detectNodeRuntime(
      JSON.stringify({ packageManager: "yarn@4.5.0", scripts: { dev: "vite" }, dependencies: { vite: "^7" } }),
      ["package.json", "yarn.lock"],
    );
    expect(result?.packageManager).toBe("yarn");
    expect(result?.installArgs).toEqual(["yarn", "install", "--mode=skip-builds", "--immutable"]);
  });

  it("detects Bun lockfiles", () => {
    const result = detectNodeRuntime(
      JSON.stringify({ scripts: { dev: "vite" }, dependencies: { vite: "^7" } }),
      ["package.json", "bun.lock"],
    );
    expect(result?.packageManager).toBe("bun");
  });
});


describe("detectPythonRuntime", () => {
  it("detects FastAPI and creates an isolated pip environment", () => {
    const result = detectPythonRuntime(
      "fastapi==0.115.0",
      "",
      ["requirements.txt", "app/main.py"],
    );
    expect(result).toMatchObject({
      kind: "python",
      framework: "fastapi",
      packageManager: "pip",
      port: 8000,
      runCommand: "/tmp/repo-preview-venv/bin/python",
      runArgs: ["-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"],
    });
    expect(result?.installCommand).toBe("bash");
    expect(result?.installArgs.join(" ")).toContain("-m pip install");
    expect(result?.installArgs.join(" ")).toContain("-r requirements.txt");
    expect(result?.installArgs.join(" ")).toContain("uvicorn");
  });

  it("detects Flask dependencies in pyproject.toml", () => {
    const result = detectPythonRuntime(
      "",
      '[project]\ndependencies = ["flask>=3.0"]',
      ["pyproject.toml", "app.py"],
    );
    expect(result).toMatchObject({
      kind: "python",
      framework: "flask",
      packageManager: "pip",
      port: 8000,
      runArgs: ["-m", "flask", "--app", "app", "run", "--host", "0.0.0.0", "--port", "8000"],
    });
    expect(result?.installArgs.join(" ")).toContain("pip install");
    expect(result?.installArgs.join(" ")).toContain(".");
  });

  it("installs FastAPI dependencies declared by Poetry without requirements.txt", () => {
    const result = detectPythonRuntime(
      "",
      `[tool.poetry.dependencies]
python = "^3.12"
fastapi = "^0.115"`,
      ["pyproject.toml", "main.py"],
    );
    expect(result?.framework).toBe("fastapi");
    expect(result?.installArgs.join(" ")).toContain("pip install");
    expect(result?.installArgs.join(" ")).toContain("fastapi uvicorn");
  });

  it("installs Django when manage.py exists but requirements omit Django", () => {
    const result = detectPythonRuntime(
      "requests>=2.0",
      "",
      ["requirements.txt", "manage.py"],
    );
    expect(result?.framework).toBe("django");
    expect(result?.installArgs.join(" ")).toContain("pip install");
    expect(result?.installArgs.join(" ")).toContain("django");
  });

  it("detects Django from manage.py and requirements.txt", () => {
    const result = detectPythonRuntime(
      "Django>=5.0",
      "",
      ["requirements.txt", "manage.py"],
    );
    expect(result).toMatchObject({
      framework: "django",
      runArgs: ["manage.py", "runserver", "0.0.0.0:8000"],
    });
  });

  it("supports a generic Python entry script", () => {
    const result = detectPythonRuntime("", "", ["main.py"]);
    expect(result).toMatchObject({
      framework: "python-script",
      script: "main.py",
      runArgs: ["main.py"],
    });
  });

  it("supports a static HTML project through Python's HTTP server", () => {
    const result = detectPythonRuntime("", "", ["index.html", "assets/site.css"]);
    expect(result).toMatchObject({
      framework: "python-static",
      script: "index.html",
      port: 8000,
      runArgs: ["-m", "http.server", "8000", "--bind", "0.0.0.0"],
    });
  });

  it("rejects incomplete FastAPI projects and unsupported Python layouts", () => {
    expect(detectPythonRuntime("fastapi", "", ["requirements.txt"])).toBeNull();
    expect(detectPythonRuntime("", "", ["README.md"])).toBeNull();
  });
});

describe("detectRuntime", () => {
  it("prefers Node.js when a package manifest has a supported script", () => {
    const result = detectRuntime({
      packageJson: JSON.stringify({ scripts: { dev: "next dev" }, dependencies: { next: "^16" } }),
      requirementsText: "fastapi",
      pyprojectText: "",
      fileNames: ["package.json", "requirements.txt", "main.py"],
    });
    expect(result?.kind).toBe("node");
    expect(result?.framework).toBe("next");
  });

  it("falls back to Python when package.json is absent", () => {
    const result = detectRuntime({
      packageJson: "",
      requirementsText: "fastapi",
      pyprojectText: "",
      fileNames: ["requirements.txt", "main.py"],
    });
    expect(result?.kind).toBe("python");
  });
});
