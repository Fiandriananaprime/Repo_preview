"use client";

import "@xterm/xterm/css/xterm.css";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft, Camera, ExternalLink, FileCode2,
  FilePlus2, Folder, GitBranch, Github, HardDriveUpload, History, Play,
  RefreshCw, Save, Settings2, Square, TerminalSquare, Trash2, X,
} from "lucide-react";
import type { FitAddon } from "@xterm/addon-fit";
import type { Terminal } from "@xterm/xterm";
import CodeMirror from "@uiw/react-codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { json } from "@codemirror/lang-json";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { markdown } from "@codemirror/lang-markdown";
import { python } from "@codemirror/lang-python";

type Project = {
  id: string;
  name: string;
  repository_url: string;
  repository_owner: string;
  repository_name: string;
  default_branch: string;
};

type Session = {
  status: string;
  startup_stage?: string | null;
  preview_url: string | null;
  preview_port: number | null;
  expires_at: string | null;
} | null;

type Version = { sha: string; createdAt: string; message: string };
type BranchPreview = { id: string; preview_key: string; source_ref: string; source_type: "branch" | "pull_request"; preview_url: string | null; preview_port: number | null; status: string; expires_at: string | null };
type EnvVariable = { name: string; updated_at: string };
type FileEntry = { name: string; path: string; type: "file" | "directory" };

const tabs = [
  { id: "preview", label: "Preview", icon: ExternalLink },
  { id: "terminal", label: "Terminal", icon: TerminalSquare },
  { id: "files", label: "Files", icon: FileCode2 },
  { id: "logs", label: "Logs", icon: History },
  { id: "environment", label: "Environment", icon: Settings2 },
  { id: "branches", label: "Branches & PRs", icon: GitBranch },
  { id: "history", label: "History", icon: History },
  { id: "settings", label: "Settings", icon: Settings2 },
] as const;

type Tab = (typeof tabs)[number]["id"];

export function ProjectConsole({ project, initialSession }: { project: Project; initialSession: Session }) {
  const [tab, setTab] = useState<Tab>("preview");
  const [session, setSession] = useState<Session>(initialSession);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [screenshot, setScreenshot] = useState(false);
  const [screenshotVersion, setScreenshotVersion] = useState(0);
  const [previewRefreshKey, setPreviewRefreshKey] = useState(0);
  const [logText, setLogText] = useState("");
  const [directoryEntries, setDirectoryEntries] = useState<FileEntry[]>([]);
  const [currentDirectory, setCurrentDirectory] = useState(".");
  const [selectedFile, setSelectedFile] = useState("");
  const [fileContent, setFileContent] = useState("");
  const [fileIsBinary, setFileIsBinary] = useState(false);
  const [fileQuery, setFileQuery] = useState("");
  const [newFilePath, setNewFilePath] = useState("");
  const [envList, setEnvList] = useState<EnvVariable[]>([]);
  const [envName, setEnvName] = useState("");
  const [envValue, setEnvValue] = useState("");
  const [versions, setVersions] = useState<Version[]>([]);
  const [branchPreviews, setBranchPreviews] = useState<BranchPreview[]>([]);
  const [branchRef, setBranchRef] = useState("");
  const [branchType, setBranchType] = useState<"branch" | "pull_request">("branch");
  const [branchLogsId, setBranchLogsId] = useState<string | null>(null);
  const [branchLogs, setBranchLogs] = useState("");
  const [branchTerminalId, setBranchTerminalId] = useState<string | null>(null);
  const [branchScreenshotVersions, setBranchScreenshotVersions] = useState<Record<string, number>>({});
  const terminalHost = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const socketRef = useRef<WebSocket | null>(null);

  const running = session?.status === "running" && Boolean(session.preview_url);
  const visibleEntries = directoryEntries.filter((entry) => entry.name.toLowerCase().includes(fileQuery.toLowerCase()));
  const editorExtensions = selectedFile.endsWith(".json") ? [json()]
    : /\.(tsx?|jsx?)$/.test(selectedFile) ? [javascript({ jsx: true, typescript: /\.tsx?$/.test(selectedFile) })]
    : /\.html?$/.test(selectedFile) ? [html()]
    : /\.css$/.test(selectedFile) ? [css()]
    : /\.md$/.test(selectedFile) ? [markdown()]
    : /\.py$/.test(selectedFile) ? [python()] : [];

  const request = useCallback(async (url: string, init?: RequestInit) => {
    const response = await fetch(url, { cache: "no-store", ...init });
    const data = response.headers.get("content-type")?.includes("application/json")
      ? await response.json()
      : null;
    if (!response.ok) throw new Error(data?.error || `Request failed (${response.status}).`);
    return data;
  }, []);

  const loadDirectory = useCallback(async (directory: string) => {
    const data = await request(`/api/projects/${project.id}/files?directory=${encodeURIComponent(directory)}`);
    setDirectoryEntries(data.entries || []);
    setCurrentDirectory(data.directory || directory);
  }, [project.id, request]);

  const refreshProject = useCallback(async () => {
    const data = await request("/api/projects");
    const current = data.projects?.find((item: {
      id: string;
      sandbox_sessions?: { status: string; startup_stage?: string | null; preview_url: string | null; preview_port?: number | null; expires_at?: string | null }[];
    }) => item.id === project.id);
    if (current) {
      const next = current.sandbox_sessions?.[0];
      setSession(next ? {
        status: next.status,
        startup_stage: next.startup_stage ?? null,
        preview_url: next.preview_url,
        preview_port: next.preview_port ?? null,
        expires_at: next.expires_at ?? null,
      } : null);
    }
  }, [project.id, request]);

  const captureScreenshot = useCallback(async (quiet = false) => {
    if (!running) return;
    try {
      setScreenshot(true);
      const data = await request(`/api/projects/${project.id}/screenshot`, { method: "POST" });
      setScreenshotVersion((version) => version + 1);
      if (data.expiresAt) setSession((current) => current ? { ...current, expires_at: data.expiresAt } : current);
      setNotice("Screenshot captured.");
    } catch (cause) {
      if (!quiet) setError(cause instanceof Error ? cause.message : "Screenshot capture failed.");
    } finally {
      setScreenshot(false);
    }
  }, [project.id, request, running]);

  const startPreview = useCallback(async () => {
    setBusy("preview");
    setError("");
    try {
      const data = await request(`/api/projects/${project.id}/preview`, { method: "POST" });
      setSession({
        status: data.status,
        preview_url: data.previewUrl,
        preview_port: data.port,
        expires_at: data.expiresAt,
      });
      setNotice(`Preview running · ${data.framework} · ${data.packageManager} · port ${data.port}`);
      window.setTimeout(() => {
        void request(`/api/projects/${project.id}/screenshot`, { method: "POST" }).then(() => setScreenshotVersion((version) => version + 1)).catch(() => undefined);
      }, 5_000);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start preview.");
    } finally {
      setBusy("");
    }
  }, [project.id, request]);

  const restartPreview = useCallback(async () => {
    setBusy("restart");
    setError("");
    try {
      const data = await request(`/api/projects/${project.id}/restart`, { method: "POST" });
      setSession((current) => current ? {
        ...current,
        status: "running",
        preview_url: data.previewUrl,
        preview_port: data.port,
        expires_at: data.expiresAt,
      } : current);
      setNotice("Preview restarted successfully.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not restart preview.");
    } finally {
      setBusy("");
    }
  }, [project.id, request]);

  const stopPreview = useCallback(async () => {
    setBusy("stop");
    setError("");
    try {
      await request(`/api/projects/${project.id}/stop`, { method: "POST" });
      setSession({ status: "stopped", preview_url: null, preview_port: null, expires_at: null });
      setNotice("Preview stopped.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not stop preview.");
    } finally {
      setBusy("");
    }
  }, [project.id, request]);

  useEffect(() => {
    if (busy !== "preview") return;
    const timer = window.setInterval(() => { void refreshProject(); }, 1_500);
    return () => window.clearInterval(timer);
  }, [busy, refreshProject]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      void captureScreenshot(true);
    }, 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [captureScreenshot, running]);

  useEffect(() => {
    if (tab !== "logs") return;
    let active = true;
    const fetchLogs = async () => {
      try {
        const data = await request(`/api/projects/${project.id}/logs`);
        if (active) setLogText(data.logs || "");
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Could not fetch logs.");
      }
    };
    void fetchLogs();
    const timer = window.setInterval(() => void fetchLogs(), 3_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [project.id, request, tab]);

  useEffect(() => {
    if (tab !== "files") return;
    void request(`/api/projects/${project.id}/files?directory=${encodeURIComponent(currentDirectory)}`)
      .then((data) => {
        setDirectoryEntries(data.entries || []);
        setCurrentDirectory(data.directory || currentDirectory);
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : "Could not list files."));
  }, [currentDirectory, project.id, request, tab]);

  useEffect(() => {
    if (tab !== "environment") return;
    void request(`/api/projects/${project.id}/env`)
      .then((data) => setEnvList(data.variables || []))
      .catch((cause) => setError(cause instanceof Error ? cause.message : "Could not load variables."));
  }, [project.id, request, tab]);

  useEffect(() => {
    if (tab !== "branches") return;
    void request(`/api/projects/${project.id}/previews`)
      .then((data) => setBranchPreviews(data.previews || []))
      .catch((cause) => setError(cause instanceof Error ? cause.message : "Could not load branch previews."));
  }, [project.id, request, tab]);

  useEffect(() => {
    if (tab !== "branches" || !branchLogsId) return;
    let active = true;
    const fetchBranchLogs = async () => {
      try {
        const data = await request(`/api/projects/${project.id}/previews/${branchLogsId}/logs`);
        if (active) setBranchLogs(data.logs || "");
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Could not fetch branch preview logs.");
      }
    };
    void fetchBranchLogs();
    const timer = window.setInterval(() => void fetchBranchLogs(), 3_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [branchLogsId, project.id, request, tab]);

  useEffect(() => {
    if (tab !== "branches" || !branchTerminalId || !terminalHost.current) return;
    let disposed = false;
    let terminal: Terminal | undefined;
    let fit: FitAddon | undefined;
    let socket: WebSocket | undefined;

    async function connectBranchTerminal() {
      try {
        const [xtermModule, fitModule, sessionData] = await Promise.all([
          import("@xterm/xterm"),
          import("@xterm/addon-fit"),
          request(`/api/projects/${project.id}/previews/${branchTerminalId}/terminal/session`, { method: "POST" }),
        ]);
        if (disposed || !terminalHost.current) return;
        terminal = new xtermModule.Terminal({
          cursorBlink: true,
          convertEol: true,
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: 12,
          theme: { background: "#080d12", foreground: "#d7e2ea", cursor: "#72f5d1" },
        });
        fit = new fitModule.FitAddon();
        terminal.loadAddon(fit);
        terminal.open(terminalHost.current);
        fit.fit();
        socket = new WebSocket(sessionData.url);
        socket.onopen = () => terminal?.writeln("\\r\\n[branch terminal connected]\\r\\n");
        socket.onmessage = (event) => terminal?.write(typeof event.data === "string" ? event.data : new Uint8Array(event.data));
        socket.onerror = () => terminal?.writeln("\\r\\n[terminal connection error]\\r\\n");
        socket.onclose = () => terminal?.writeln("\\r\\n[terminal disconnected]\\r\\n");
        terminal.onData((data) => {
          if (socket?.readyState === WebSocket.OPEN) socket.send(data);
        });
        window.addEventListener("resize", resize);
      } catch (cause) {
        if (!disposed) setError(cause instanceof Error ? cause.message : "Could not open branch terminal.");
      }
    }
    function resize() { fit?.fit(); }
    void connectBranchTerminal();

    return () => {
      disposed = true;
      window.removeEventListener("resize", resize);
      socket?.close();
      terminal?.dispose();
    };
  }, [branchTerminalId, project.id, request, tab]);

  const loadVersions = useCallback(async () => {
    const data = await request(`/api/projects/${project.id}/versions`);
    setVersions(data.versions || []);
  }, [project.id, request]);

  const activateTab = useCallback(async (nextTab: Tab) => {
    setTab(nextTab);
    if (nextTab === "history") {
      try {
        await loadVersions();
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not load history.");
      }
    }
  }, [loadVersions]);

  useEffect(() => {
    if (tab !== "terminal" || !terminalHost.current) return;
    let disposed = false;
    let terminal: Terminal | undefined;
    let fit: FitAddon | undefined;
    let socket: WebSocket | undefined;

    async function connect() {
      try {
        const [xtermModule, fitModule, sessionData] = await Promise.all([
          import("@xterm/xterm"),
          import("@xterm/addon-fit"),
          request(`/api/projects/${project.id}/terminal/session`, { method: "POST" }),
        ]);
        if (disposed || !terminalHost.current) return;
        terminal = new xtermModule.Terminal({
          cursorBlink: true,
          convertEol: true,
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: 12,
          theme: { background: "#080d12", foreground: "#d7e2ea", cursor: "#72f5d1" },
        });
        fit = new fitModule.FitAddon();
        terminal.loadAddon(fit);
        terminal.open(terminalHost.current);
        fit.fit();
        terminalRef.current = terminal;
        terminal.writeln("Repo Preview interactive terminal");
        terminal.writeln("Commands run inside this project's isolated Sandbox.\r\n");
        socket = new WebSocket(sessionData.url);
        socketRef.current = socket;
        socket.onopen = () => terminal?.writeln("\r\n[connected]\r\n");
        socket.onmessage = (event) => terminal?.write(typeof event.data === "string" ? event.data : new Uint8Array(event.data));
        socket.onerror = () => terminal?.writeln("\r\n[terminal connection error]\r\n");
        socket.onclose = () => terminal?.writeln("\r\n[terminal disconnected]\r\n");
        terminal.onData((data) => {
          if (socket?.readyState === WebSocket.OPEN) socket.send(data);
        });
        window.addEventListener("resize", resize);
      } catch (cause) {
        if (!disposed) setError(cause instanceof Error ? cause.message : "Could not open interactive terminal.");
      }
    }
    function resize() { fit?.fit(); }
    void connect();

    return () => {
      disposed = true;
      window.removeEventListener("resize", resize);
      socket?.close();
      terminal?.dispose();
      socketRef.current = null;
      terminalRef.current = null;
    };
  }, [project.id, request, tab]);

  async function openFile(path: string) {
    setBusy("file");
    setError("");
    setFileIsBinary(false);
    try {
      const data = await request(`/api/projects/${project.id}/files?path=${encodeURIComponent(path)}`);
      setSelectedFile(path);
      setFileContent(data.content);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not open file.";
      if (message.includes("Binary files") || message.includes("Download instead")) {
        setSelectedFile(path);
        setFileContent("");
        setFileIsBinary(true);
      } else {
        setError(message);
      }
    } finally {
      setBusy("");
    }
  }

  async function saveFile() {
    setBusy("file");
    setError("");
    try {
      await request(`/api/projects/${project.id}/files`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: selectedFile, content: fileContent }),
      });
      const requiresRestart = /(^|\/)(package\.json|package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|next\.config\.[^/]+|vite\.config\.[^/]+|astro\.config\.[^/]+|tsconfig\.json|\.env(?:\.[^/]*)?)$/.test(selectedFile);
      if (running && requiresRestart) {
        const data = await request(`/api/projects/${project.id}/restart`, { method: "POST" });
        setSession((current) => current ? { ...current, preview_url: data.previewUrl, preview_port: data.port, expires_at: data.expiresAt } : current);
        setNotice(`Saved ${selectedFile} and restarted the preview.`);
      } else {
        setNotice(`Saved ${selectedFile}. The development server will hot-reload when supported.`);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save file or restart preview.");
    } finally {
      setBusy("");
    }
  }

  async function createFile() {
    if (!newFilePath.trim()) return;
    setBusy("file");
    try {
      await request(`/api/projects/${project.id}/files`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: newFilePath, content: "" }),
      });
      await loadDirectory(currentDirectory);
      setNewFilePath("");
      setNotice("File created.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create file.");
    } finally {
      setBusy("");
    }
  }

  async function deleteFile() {
    if (!selectedFile || !window.confirm(`Delete ${selectedFile} permanently?`)) return;
    setBusy("file");
    try {
      await request(`/api/projects/${project.id}/files?path=${encodeURIComponent(selectedFile)}`, { method: "DELETE" });
      await loadDirectory(currentDirectory);
      setSelectedFile("");
      setFileContent("");
      setFileIsBinary(false);
      setNotice("File deleted.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete file.");
    } finally {
      setBusy("");
    }
  }

  async function uploadFile(file?: File) {
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setError("The upload limit is 1 MB.");
      return;
    }
    setBusy("upload");
    try {
      const contentBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("Could not read the selected file."));
        reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
        reader.readAsDataURL(file);
      });
      const uploadPath = currentDirectory === "." ? file.name : `${currentDirectory}/${file.name}`;
      await request(`/api/projects/${project.id}/files/upload`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: uploadPath, contentBase64 }),
      });
      await loadDirectory(currentDirectory);
      setNotice(`Uploaded ${file.name}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Upload failed.");
    } finally {
      setBusy("");
    }
  }

  async function restartAfterEnvironmentChange() {
    if (!running) return false;
    const data = await request(`/api/projects/${project.id}/restart`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reinstallDependencies: false }),
    });
    setSession((current) => current ? {
      ...current,
      preview_url: data.previewUrl,
      preview_port: data.port,
      expires_at: data.expiresAt,
    } : current);
    return true;
  }

  async function saveEnvironmentVariable() {
    if (!envName.trim() || !envValue) return;
    setBusy("env");
    try {
      await request(`/api/projects/${project.id}/env`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variables: { [envName]: envValue } }),
      });
      setEnvList((current) => [...current.filter((item) => item.name !== envName), { name: envName, updated_at: new Date().toISOString() }].sort((a, b) => a.name.localeCompare(b.name)));
      setEnvName("");
      setEnvValue("");
      const restarted = await restartAfterEnvironmentChange();
      setNotice(restarted ? "Environment variable encrypted and preview restarted." : "Environment variable saved encrypted. It will apply next time the preview starts.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save variable.");
    } finally {
      setBusy("");
    }
  }

  async function deleteEnvironmentVariable(name: string) {
    if (!window.confirm(`Delete ${name}?`)) return;
    try {
      await request(`/api/projects/${project.id}/env?name=${encodeURIComponent(name)}`, { method: "DELETE" });
      setEnvList((current) => current.filter((item) => item.name !== name));
      const restarted = await restartAfterEnvironmentChange();
      setNotice(restarted ? `${name} deleted and preview restarted.` : `${name} deleted.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete variable.");
    }
  }

  async function createBranchPreview() {
    if (!branchRef.trim()) return;
    setBusy("branch");
    setError("");
    try {
      const data = await request(`/api/projects/${project.id}/previews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ref: branchRef, type: branchType }),
      });
      setBranchPreviews((current) => [data.preview, ...current]);
      setBranchRef("");
      setNotice(`Preview ready · ${data.framework} · ${data.packageManager}`);
      window.setTimeout(() => {
        void request(`/api/projects/${project.id}/previews/${data.preview.id}/screenshot`, { method: "POST" })
          .then(() => setBranchScreenshotVersions((current) => ({ ...current, [data.preview.id]: (current[data.preview.id] ?? 0) + 1 })))
          .catch(() => undefined);
      }, 5_000);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create branch preview.");
    } finally {
      setBusy("");
    }
  }

  async function captureBranchScreenshot(previewId: string) {
    setBusy(`screenshot:${previewId}`);
    try {
      await request(`/api/projects/${project.id}/previews/${previewId}/screenshot`, { method: "POST" });
      setBranchScreenshotVersions((current) => ({ ...current, [previewId]: (current[previewId] ?? 0) + 1 }));
      setNotice("Branch preview screenshot captured.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not capture branch screenshot.");
    } finally {
      setBusy("");
    }
  }

  useEffect(() => {
    const runningBranches = branchPreviews.filter((item) => item.status === "running");
    if (runningBranches.length === 0) return;
    const timer = window.setInterval(() => {
      for (const item of runningBranches) {
        void request(`/api/projects/${project.id}/previews/${item.id}/screenshot`, { method: "POST" })
          .then(() => setBranchScreenshotVersions((current) => ({ ...current, [item.id]: (current[item.id] ?? 0) + 1 })))
          .catch(() => undefined);
      }
    }, 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [branchPreviews, project.id, request]);

  async function restartBranchPreview(previewId: string) {
    setBusy(previewId);
    setError("");
    try {
      const data = await request(`/api/projects/${project.id}/previews/${previewId}/restart`, {
        method: "POST",
      });
      setBranchPreviews((current) => current.map((item) =>
        item.id === previewId ? { ...item, ...data.preview } : item
      ));
      setNotice(`Branch preview restarted · ${data.framework} · ${data.packageManager}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not restart branch preview.");
    } finally {
      setBusy("");
    }
  }

  async function stopBranchPreview(previewId: string) {
    setBusy(previewId);
    try {
      await request(`/api/projects/${project.id}/previews/${previewId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "stop" }),
      });
      setBranchPreviews((current) => current.map((item) => item.id === previewId ? { ...item, status: "stopped", preview_url: null, preview_port: null } : item));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not stop branch preview.");
    } finally {
      setBusy("");
    }
  }

  async function deleteBranchPreview(previewId: string) {
    if (!window.confirm("Delete this branch preview and its Sandbox?")) return;
    setBusy(previewId);
    try {
      await request(`/api/projects/${project.id}/previews/${previewId}`, { method: "DELETE" });
      setBranchPreviews((current) => current.filter((item) => item.id !== previewId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete branch preview.");
    } finally {
      setBusy("");
    }
  }

  async function saveVersion() {
    setBusy("history");
    try {
      const data = await request(`/api/projects/${project.id}/versions`, { method: "POST" });
      setNotice(`Saved version ${String(data.sha).slice(0, 7)}.`);
      await loadVersions();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save version.");
    } finally {
      setBusy("");
    }
  }

  async function restoreVersion(sha: string) {
    if (!window.confirm("Restore this version? A recovery branch will be created first.")) return;
    setBusy("history");
    try {
      const data = await request(`/api/projects/${project.id}/versions/restore`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sha }),
      });
      setNotice(`Version restored. Recovery branch: ${data.recoveryBranch}`);
      await loadVersions();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not restore version.");
    } finally {
      setBusy("");
    }
  }

  async function clearLogs() {
    try {
      await request(`/api/projects/${project.id}/logs`, { method: "DELETE" });
      setLogText("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not clear logs.");
    }
  }

  async function deleteProject() {
    if (!window.confirm("Permanently delete this project and its Sandbox?")) return;
    setBusy("delete");
    try {
      await request(`/api/projects/${project.id}`, { method: "DELETE" });
      window.location.assign("/dashboard");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete project.");
      setBusy("");
    }
  }

  return (
    <main className="min-h-screen bg-[#05080c] text-slate-200">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-4 md:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/dashboard" aria-label="Back to projects" className="rounded-lg border border-white/10 p-2 text-slate-400 hover:text-white">
            <ArrowLeft size={15} />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500"><Github size={12} /> {project.repository_owner}/{project.repository_name}</div>
            <h1 className="truncate text-lg font-semibold text-white">{project.name}</h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <a href={project.repository_url} target="_blank" rel="noreferrer" className="hidden items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/5 sm:flex">
            Source <ExternalLink size={12} />
          </a>
          {running ? (
            <>
              <button onClick={() => void restartPreview()} disabled={Boolean(busy)} className="rounded-lg border border-white/10 px-3 py-2 text-xs hover:bg-white/5 disabled:opacity-40"><RefreshCw size={13} className="mr-1 inline" /> Restart</button>
              <button onClick={() => void stopPreview()} disabled={Boolean(busy)} className="rounded-lg border border-white/10 px-3 py-2 text-xs hover:bg-white/5 disabled:opacity-40"><Square size={12} className="mr-1 inline" /> Stop</button>
            </>
          ) : (
            <button onClick={() => void startPreview()} disabled={Boolean(busy)} className="rounded-lg bg-[#72f5d1] px-3 py-2 text-xs font-semibold text-[#04100d] disabled:opacity-40"><Play size={12} className="mr-1 inline" /> {busy === "preview" ? session?.startup_stage === "installing" ? "Installing dependencies…" : session?.startup_stage === "starting" ? "Starting server…" : session?.startup_stage === "checking" ? "Checking readiness…" : "Preparing sandbox…" : "Start preview"}</button>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-[1500px] px-4 py-5 md:px-8">
        {error && <div role="alert" className="mb-3 flex items-start justify-between rounded-lg border border-rose-400/20 bg-rose-400/[0.06] p-3 text-xs text-rose-200">{error}<button onClick={() => setError("")} aria-label="Dismiss"><X size={14}/></button></div>}
        {notice && <div role="status" className="mb-3 flex items-start justify-between rounded-lg border border-[#72f5d1]/20 bg-[#72f5d1]/[0.06] p-3 text-xs text-[#a6f7e2]">{notice}<button onClick={() => setNotice("")} aria-label="Dismiss"><X size={14}/></button></div>}

        <nav className="mb-4 flex gap-1 overflow-x-auto rounded-xl border border-white/[0.07] bg-[#0a1017] p-1.5">
          {tabs.map((item) => (
            <button key={item.id} onClick={() => void activateTab(item.id)} className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs transition ${tab === item.id ? "bg-[#72f5d1]/10 text-[#72f5d1]" : "text-slate-400 hover:bg-white/5 hover:text-white"}`}>
              <item.icon size={13}/>{item.label}
            </button>
          ))}
        </nav>

        {tab === "preview" && (
          <section className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0a1017]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-white">Live preview</p>
                <p className="truncate text-[10px] text-slate-500">{session?.preview_url || "Start the preview to open your application."}</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => void captureScreenshot()} disabled={!running || screenshot} className="rounded-lg border border-white/10 px-3 py-2 text-[11px] disabled:opacity-40"><Camera size={12} className="mr-1 inline"/>{screenshot ? "Capturing…" : "Capture screenshot"}</button>
                <button onClick={() => { setPreviewRefreshKey((key) => key + 1); void refreshProject(); }} aria-label="Refresh preview" className="rounded-lg border border-white/10 px-3 py-2 text-[11px]"><RefreshCw size={12}/></button>
                {session?.preview_url && <a href={session.preview_url} target="_blank" rel="noreferrer" className="rounded-lg border border-white/10 px-3 py-2 text-[11px]"><ExternalLink size={12}/></a>}
              </div>
            </div>
            {running && session?.preview_url ? (
              <iframe key={previewRefreshKey} title={`${project.name} preview`} src={session.preview_url} className="h-[min(72vh,850px)] w-full bg-white" sandbox="allow-forms allow-modals allow-popups allow-scripts allow-same-origin" />
            ) : (
              <div className="grid min-h-[460px] place-items-center text-center">
                <div><Play size={24} className="mx-auto text-[#72f5d1]"/><p className="mt-3 text-sm text-white">Preview is stopped</p><p className="mt-1 text-xs text-slate-500">Start it to view your application here.</p></div>
              </div>
            )}
            <div className="border-t border-white/[0.07] p-4">
              <p className="mb-2 text-[10px] font-medium uppercase tracking-wider text-slate-500">Latest screenshot</p>
              <img src={`/api/projects/${project.id}/screenshot?v=${screenshotVersion}`} alt="Latest preview screenshot" className="max-h-[420px] max-w-full rounded-lg border border-white/10 object-contain" onError={(event) => { event.currentTarget.style.display = "none"; }} />
            </div>
          </section>
        )}

        {tab === "terminal" && (
          <section className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#080d12]">
            <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3"><div><p className="text-xs font-medium text-white">Interactive shell</p><p className="text-[10px] text-slate-500">PTY inside the project Sandbox</p></div><span className={`rounded-full px-2 py-1 text-[10px] ${running ? "bg-[#72f5d1]/10 text-[#72f5d1]" : "bg-white/5 text-slate-500"}`}>{running ? "Sandbox running" : "Start preview first"}</span></div>
            <div ref={terminalHost} className="h-[65vh] min-h-[360px] p-3" />
          </section>
        )}

        {tab === "files" && (
          <section className="grid min-h-[65vh] overflow-hidden rounded-xl border border-white/[0.08] bg-[#0a1017] lg:grid-cols-[280px_1fr]">
            <aside className="border-b border-white/[0.08] p-3 lg:border-b-0 lg:border-r">
              <div className="mb-2 flex items-center justify-between"><p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Project files</p><button onClick={() => void loadDirectory(currentDirectory).catch(()=>undefined)} aria-label="Refresh files"><RefreshCw size={12}/></button></div><div className="mb-2 flex items-center gap-2 text-[10px] text-slate-500"><button disabled={currentDirectory === "."} onClick={() => { const parent = currentDirectory.includes("/") ? currentDirectory.slice(0, currentDirectory.lastIndexOf("/")) : "."; void loadDirectory(parent); }} className="rounded border border-white/10 px-2 py-1 disabled:opacity-30">Up</button><span className="truncate font-mono">{currentDirectory === "." ? "/" : `/${currentDirectory}`}</span></div>
              <input value={fileQuery} onChange={(event) => setFileQuery(event.target.value)} placeholder="Search files…" aria-label="Search project files" className="mb-2 w-full rounded-md border border-white/10 bg-[#060a0f] px-2 py-2 text-[10px] outline-none" />
              <div className="mb-3 flex gap-1">
                <input value={newFilePath} onChange={(event)=>setNewFilePath(event.target.value)} placeholder="folder/new-file.txt" className="min-w-0 flex-1 rounded-md border border-white/10 bg-[#060a0f] px-2 py-2 text-[10px] outline-none"/>
                <button onClick={()=>void createFile()} className="rounded-md border border-white/10 px-2" aria-label="Create file"><FilePlus2 size={13}/></button>
              </div>
              <label className="mb-3 flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-white/15 px-2 py-2 text-[10px] text-slate-400 hover:text-white"><HardDriveUpload size={12}/> Upload file (1 MB)<input type="file" className="hidden" onChange={(event)=>void uploadFile(event.target.files?.[0])}/></label>
              <div className="max-h-[50vh] space-y-0.5 overflow-auto">{visibleEntries.map((entry)=><button key={entry.path} onClick={()=>entry.type === "directory" ? void loadDirectory(entry.path) : void openFile(entry.path)} className={`flex w-full items-center gap-2 truncate rounded-md px-2 py-1.5 text-left font-mono text-[10px] ${selectedFile===entry.path?"bg-[#72f5d1]/10 text-[#72f5d1]":"text-slate-400 hover:bg-white/5"}`}>{entry.type === "directory" ? <Folder size={11} className="text-[#72f5d1]"/> : <FileCode2 size={11}/>}<span className="truncate">{entry.name}</span></button>)}{visibleEntries.length === 0 && <p className="px-2 py-3 text-[10px] text-slate-600">This folder is empty.</p>}</div>
            </aside>
            <div className="flex min-h-[500px] min-w-0 flex-col">
              {selectedFile ? <><div className="flex items-center justify-between border-b border-white/10 px-4 py-3"><span className="truncate text-xs text-slate-300">{selectedFile}</span><div className="flex items-center gap-2"><a href={`/api/projects/${project.id}/files?path=${encodeURIComponent(selectedFile)}&download=1`} className="rounded-md border border-white/10 px-3 py-1.5 text-[10px] hover:bg-white/5">Download</a><button onClick={()=>void deleteFile()} disabled={Boolean(busy)} aria-label="Delete file" className="rounded-md border border-rose-400/20 px-2 py-1.5 text-[10px] text-rose-300 hover:bg-rose-400/10 disabled:opacity-40"><Trash2 size={12}/></button><button onClick={()=>void saveFile()} disabled={Boolean(busy)||fileIsBinary} className="rounded-md bg-[#72f5d1] px-3 py-1.5 text-[10px] font-semibold text-[#04100d] disabled:opacity-40"><Save size={11} className="mr-1 inline"/> Save</button></div></div><div className="min-h-[480px] flex-1 overflow-auto bg-[#080d12] text-sm">{fileIsBinary ? <div className="grid min-h-[480px] place-items-center px-6 text-center text-xs text-slate-500">This file is binary or larger than the 200 KB editor limit. Use Download to retrieve it.</div> : <CodeMirror value={fileContent} onChange={setFileContent} height="100%" theme="dark" extensions={editorExtensions} basicSetup={{ lineNumbers: true, foldGutter: true, highlightActiveLine: true, bracketMatching: true, autocompletion: true }}/>}</div></> : <div className="grid flex-1 place-items-center text-xs text-slate-500"><p><Folder size={18} className="mx-auto mb-2"/>Select a file to edit</p></div>}
            </div>
          </section>
        )}

        {tab === "logs" && (
          <section className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#080d12]">
            <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3"><div><p className="text-xs font-medium text-white">Preview logs</p><p className="text-[10px] text-slate-500">Refreshes every 3 seconds · last 500 lines</p></div><button onClick={()=>void clearLogs()} className="rounded-lg border border-white/10 px-3 py-2 text-[10px]"><Trash2 size={11} className="mr-1 inline"/> Clear</button></div>
            <pre className="h-[65vh] min-h-[360px] overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-[11px] leading-relaxed text-slate-300">{logText || "No preview logs yet."}</pre>
          </section>
        )}

        {tab === "environment" && (
          <section className="max-w-3xl rounded-xl border border-white/[0.08] bg-[#0a1017] p-5">
            <h2 className="text-sm font-semibold text-white">Environment variables</h2><p className="mt-1 text-xs leading-relaxed text-slate-500">Values are encrypted with AES-256-GCM at rest and are never returned to the browser. Changes apply after a preview restart.</p>
            <div className="mt-5 grid gap-2 sm:grid-cols-[1fr_1.5fr_auto]"><input value={envName} onChange={(event)=>setEnvName(event.target.value)} placeholder="API_BASE_URL" className="rounded-lg border border-white/10 bg-[#060a0f] px-3 py-2 text-xs outline-none"/><input value={envValue} onChange={(event)=>setEnvValue(event.target.value)} placeholder="Value (hidden while typing)" type="password" className="rounded-lg border border-white/10 bg-[#060a0f] px-3 py-2 text-xs outline-none"/><button onClick={()=>void saveEnvironmentVariable()} disabled={busy==="env"||!envName||!envValue} className="rounded-lg bg-[#72f5d1] px-4 py-2 text-xs font-semibold text-[#04100d] disabled:opacity-40">Save</button></div>
            <div className="mt-5 divide-y divide-white/[0.07]">{envList.map((item)=><div key={item.name} className="flex items-center justify-between py-3"><div><p className="font-mono text-xs text-slate-200">{item.name}</p><p className="mt-1 text-[10px] text-slate-600">Encrypted · updated {new Date(item.updated_at).toLocaleString()}</p></div><button onClick={()=>void deleteEnvironmentVariable(item.name)} aria-label={`Delete ${item.name}`} className="rounded-md p-2 text-slate-500 hover:bg-rose-400/10 hover:text-rose-300"><Trash2 size={13}/></button></div>)}</div>
          </section>
        )}

        {tab === "branches" && (
          <section className="rounded-xl border border-white/[0.08] bg-[#0a1017] p-5">
            <div className="mb-5">
              <h2 className="text-sm font-semibold text-white">Independent branch and pull request previews</h2>
              <p className="mt-1 text-xs text-slate-500">Each preview gets its own isolated Sandbox, URL and lifecycle. The account limit of two active previews includes the main preview.</p>
            </div>
            <div className="grid gap-2 sm:grid-cols-[180px_1fr_auto]">
              <select value={branchType} onChange={(event)=>setBranchType(event.target.value as "branch" | "pull_request")} className="rounded-lg border border-white/10 bg-[#060a0f] px-3 py-2 text-xs text-slate-200 outline-none"><option value="branch">Git branch</option><option value="pull_request">Pull request #</option></select>
              <input value={branchRef} onChange={(event)=>setBranchRef(event.target.value)} placeholder={branchType==="branch"?"feature/my-branch":"42"} className="rounded-lg border border-white/10 bg-[#060a0f] px-3 py-2 text-xs text-slate-200 outline-none"/>
              <button onClick={()=>void createBranchPreview()} disabled={!branchRef.trim()||busy==="branch"} className="rounded-lg bg-[#72f5d1] px-4 py-2 text-xs font-semibold text-[#04100d] disabled:opacity-40">{busy==="branch"?"Creating…":"Create preview"}</button>
            </div>
            <div className="mt-5 divide-y divide-white/[0.07]">
              {branchPreviews.length===0 ? <p className="py-8 text-center text-xs text-slate-500">No branch previews yet.</p> : branchPreviews.map((item)=><div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="min-w-0"><div className="flex items-center gap-2"><GitBranch size={13} className="text-[#72f5d1]"/><p className="truncate text-xs font-medium text-slate-200">{item.source_type==="pull_request"?"Pull request":"Branch"} · {item.preview_key.replace(/^(branch|pr):/,"")}</p><span className="rounded-full bg-white/[0.06] px-2 py-1 text-[9px] text-slate-400">{item.status}</span></div><p className="mt-1 truncate text-[10px] text-slate-500">{item.preview_url||item.source_ref}</p></div>
                <div className="flex gap-2">
                  {item.preview_url&&<><a href={item.preview_url} target="_blank" rel="noreferrer" className="rounded-lg border border-white/10 px-3 py-2 text-[10px] hover:bg-white/5">Open <ExternalLink size={10} className="ml-1 inline"/></a><button onClick={()=>void captureBranchScreenshot(item.id)} disabled={busy===`screenshot:${item.id}`} className="rounded-lg border border-white/10 px-3 py-2 text-[10px] hover:bg-white/5"><Camera size={10} className="mr-1 inline"/>Capture</button><button onClick={()=>{setBranchLogsId(branchLogsId===item.id?null:item.id);setBranchTerminalId(null);}} className={`rounded-lg border px-3 py-2 text-[10px] ${branchLogsId===item.id?"border-[#72f5d1]/30 text-[#72f5d1]":"border-white/10 hover:bg-white/5"}`}>Logs</button><button onClick={()=>{setBranchTerminalId(branchTerminalId===item.id?null:item.id);setBranchLogsId(null);}} className={`rounded-lg border px-3 py-2 text-[10px] ${branchTerminalId===item.id?"border-[#72f5d1]/30 text-[#72f5d1]":"border-white/10 hover:bg-white/5"}`}>Terminal</button></>}
                  {item.status==="running"&&<button onClick={()=>void stopBranchPreview(item.id)} disabled={busy===item.id} className="rounded-lg border border-white/10 px-3 py-2 text-[10px] hover:bg-white/5">Stop</button>}
                  {(item.status==="stopped"||item.status==="failed")&&<button onClick={()=>void restartBranchPreview(item.id)} disabled={busy===item.id} className="rounded-lg border border-[#72f5d1]/25 px-3 py-2 text-[10px] text-[#72f5d1] hover:bg-[#72f5d1]/10">{busy===item.id?"Starting…":"Restart"}</button>}
                  <button onClick={()=>void deleteBranchPreview(item.id)} disabled={busy===item.id} className="rounded-lg border border-rose-400/20 px-3 py-2 text-[10px] text-rose-300 hover:bg-rose-400/10">Delete</button>
                </div>
              </div>)}
            </div>
            {branchLogsId && (
              <div className="mt-5 overflow-hidden rounded-lg border border-white/[0.08] bg-[#080d12]">
                <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5"><p className="text-xs text-slate-300">Branch preview logs</p><button onClick={()=>setBranchLogsId(null)} className="text-[10px] text-slate-500 hover:text-white">Close</button></div>
                <pre className="max-h-[360px] overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-[10px] leading-relaxed text-slate-300">{branchLogs || "No branch preview logs yet."}</pre>
              </div>
            )}
            {branchTerminalId && (
              <div className="mt-5 overflow-hidden rounded-lg border border-white/[0.08] bg-[#080d12]">
                <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5"><p className="text-xs text-slate-300">Branch preview terminal</p><button onClick={()=>setBranchTerminalId(null)} className="text-[10px] text-slate-500 hover:text-white">Close</button></div>
                <div ref={terminalHost} className="h-[420px] p-3" />
              </div>
            )}
            {Object.entries(branchScreenshotVersions).map(([previewId, version]) => (
              <div key={previewId} className="mt-4 rounded-lg border border-white/[0.08] p-3">
                <p className="mb-2 text-[10px] uppercase tracking-wider text-slate-500">Latest captured branch screenshot</p>
                <img src={`/api/projects/${project.id}/previews/${previewId}/screenshot?v=${version}`} alt="Branch preview screenshot" className="max-h-[360px] max-w-full rounded-md object-contain" />
              </div>
            ))}
          </section>
        )}

        {tab === "history" && (
          <section className="max-w-4xl rounded-xl border border-white/[0.08] bg-[#0a1017] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-sm font-semibold text-white">Version history</h2><p className="mt-1 text-xs text-slate-500">Local Git checkpoints in this Sandbox. Restore creates a recovery branch first.</p></div><button onClick={()=>void saveVersion()} disabled={Boolean(busy)} className="rounded-lg bg-[#72f5d1] px-3 py-2 text-xs font-semibold text-[#04100d] disabled:opacity-40"><Save size={12} className="mr-1 inline"/> Save current version</button></div>
            <div className="mt-5 divide-y divide-white/[0.07]">{versions.map((version)=><div key={version.sha} className="flex flex-wrap items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-xs text-slate-200">{version.message}</p><p className="mt-1 font-mono text-[10px] text-slate-500">{version.sha.slice(0,12)} · {new Date(version.createdAt).toLocaleString()}</p></div><button onClick={()=>void restoreVersion(version.sha)} disabled={Boolean(busy)} className="rounded-lg border border-white/10 px-3 py-2 text-[10px] hover:bg-white/5 disabled:opacity-40">Restore</button></div>)}</div>
          </section>
        )}

        {tab === "settings" && (
          <section className="max-w-3xl rounded-xl border border-white/[0.08] bg-[#0a1017] p-5">
            <h2 className="text-sm font-semibold text-white">Project settings</h2>
            <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2"><div className="rounded-lg border border-white/[0.07] p-3"><p className="text-slate-500">Repository</p><p className="mt-1 break-all text-slate-200">{project.repository_url}</p></div><div className="rounded-lg border border-white/[0.07] p-3"><p className="text-slate-500">Default branch</p><p className="mt-1 text-slate-200">{project.default_branch}</p></div><div className="rounded-lg border border-white/[0.07] p-3"><p className="text-slate-500">Preview status</p><p className="mt-1 text-slate-200">{session?.status || "not started"}</p></div><div className="rounded-lg border border-white/[0.07] p-3"><p className="text-slate-500">Preview expiry</p><p className="mt-1 text-slate-200">{session?.expires_at ? new Date(session.expires_at).toLocaleString() : "—"}</p></div></div>
            <div className="mt-6 border-t border-white/[0.07] pt-5"><h3 className="text-xs font-semibold text-rose-300">Danger zone</h3><p className="mt-1 text-xs text-slate-500">Delete the project metadata and its isolated Sandbox permanently.</p><button onClick={()=>void deleteProject()} disabled={busy==="delete"} className="mt-3 rounded-lg border border-rose-400/30 px-3 py-2 text-xs text-rose-300 hover:bg-rose-400/10 disabled:opacity-40">{busy==="delete"?"Deleting…":"Delete project"}</button></div>
          </section>
        )}

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-600"><span>Repo Preview · Isolated project console</span><Link href="/dashboard" className="hover:text-slate-300">Back to projects</Link></footer>
      </div>
    </main>
  );
}
