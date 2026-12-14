"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Box,
  Bell,
  Check,
  ChevronRight,
  Clock3,
  Code2,
  ExternalLink,
  Github,
  GitBranch,
  LoaderCircle,
  LogOut,
  Menu,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Square,
  TerminalSquare,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { PreviewStartupDialog } from "@/components/preview-startup-dialog";

type ProjectNotification = { id: string; project_id: string | null; notification_type: string; title: string; message: string; read_at: string | null; created_at: string };

type Project = {
  id: string;
  name: string;
  repository_url: string;
  repository_owner: string;
  repository_name: string;
  default_branch: string;
  created_at: string;
  thumbnail_url?: string | null;
  sandbox_sessions?: { id: string; status: string; startup_stage?: string | null; preview_url: string | null; preview_port?: number | null; expires_at?: string | null }[];
};

const guides = [
  { icon: ShieldCheck, title: "Isolated execution", desc: "Project commands run in a dedicated Vercel Sandbox microVM." },
  { icon: GitBranch, title: "GitHub public & private", desc: "Connect the GitHub App to import authorized private repositories." },
  { icon: TerminalSquare, title: "Live preview", desc: "Development servers are exposed through a sandbox URL." },
];

export function Workspace({ userName }: { userName: string }) {
  const supabase = createClient();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [repoUrl, setRepoUrl] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "running" | "stopped">("all");
  const [sortBy, setSortBy] = useState<"recent" | "name-asc" | "name-desc">("recent");
  const [notifications, setNotifications] = useState<ProjectNotification[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const [toolProject, setToolProject] = useState<Project | null>(null);
  const [toolMode, setToolMode] = useState<"terminal" | "files">("terminal");
  const [command, setCommand] = useState("");
  const [terminalOutput, setTerminalOutput] = useState("");
  const [terminalBusy, setTerminalBusy] = useState(false);
  const [fileList, setFileList] = useState<string[]>([]);
  const [selectedFile, setSelectedFile] = useState("");
  const [fileContent, setFileContent] = useState("");
  const [fileBusy, setFileBusy] = useState(false);
  const [startup, setStartup] = useState<{ projectId: string; projectName: string } | null>(null);
  const [startupError, setStartupError] = useState("");

  const initial = userName.slice(0, 1).toUpperCase();
  const activeCount = projects.filter((project) =>
    project.sandbox_sessions?.some((session) => session.status === "running"),
  ).length;
  const filteredProjects = projects.filter((project) => {
    const term = query.trim().toLowerCase();
    const matchesSearch = !term ||
      project.name.toLowerCase().includes(term) ||
      project.repository_owner.toLowerCase().includes(term) ||
      project.repository_name.toLowerCase().includes(term);
    const isRunning = project.sandbox_sessions?.some((session) => session.status === "running") ?? false;
    const matchesStatus = statusFilter === "all" || (statusFilter === "running" ? isRunning : !isRunning);
    return matchesSearch && matchesStatus;
  });
  const unreadNotifications = notifications.filter((item) => !item.read_at).length;
  const visibleProjects = [...filteredProjects].sort((a, b) => {
    if (sortBy === "name-asc") return a.name.localeCompare(b.name);
    if (sortBy === "name-desc") return b.name.localeCompare(a.name);
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  const loadNotifications = useCallback(async () => {
    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      const data = await response.json();
      if (response.ok) setNotifications(data.notifications || []);
    } catch {
      // The project workspace remains usable if the inbox is unavailable.
    }
  }, []);

  const markNotificationsRead = useCallback(async (id?: string) => {
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(id ? { id } : { all: true }),
      });
      if (!response.ok) return;
      const readAt = new Date().toISOString();
      setNotifications((current) => current.map((item) => !id || item.id === id ? { ...item, read_at: readAt } : item));
    } catch {
      // Keep the current inbox state; the next refresh can retry.
    }
  }, []);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/projects", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load projects.");
      setProjects(data.projects || []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load projects.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProjects();
    void loadNotifications();
    const timer = window.setInterval(() => void loadNotifications(), 15_000);
    return () => window.clearInterval(timer);
  }, [loadNotifications, loadProjects]);

  const refreshSessions = useCallback(async () => {
    try {
      const response = await fetch("/api/projects", { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json();
      setProjects(data.projects || []);
    } catch {
      // Keep the current list; the next refresh can retry.
    }
  }, []);

  useEffect(() => {
    if (!startup) return;
    const timer = window.setInterval(() => void refreshSessions(), 1_500);
    return () => window.clearInterval(timer);
  }, [refreshSessions, startup]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setShowImport(false);
        setSidebarOpen(false);
        setToolProject(null);
        setNotificationsOpen(false);
      }
      const target = event.target as HTMLElement | null;
      const typing = target && ["INPUT", "TEXTAREA"].includes(target.tagName);
      if (event.key === "/" && !typing) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function importRepository(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("import");
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repositoryUrl: repoUrl }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Import failed.");
      setRepoUrl("");
      setShowImport(false);
      setNotice("Repository imported into an isolated sandbox.");
      await loadProjects();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Import failed.");
    } finally {
      setBusy(null);
    }
  }

  async function preview(id: string) {
    const target = projects.find((item) => item.id === id);
    setBusy(id);
    setError("");
    setNotice("");
    setStartupError("");
    setStartup({ projectId: id, projectName: target?.name || "This project" });
    try {
      const response = await fetch(`/api/projects/${id}/preview`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not start preview.");
      setStartup(null);
      setNotice("Preview started.");
      await loadProjects();
      if (data.previewUrl) window.open(data.previewUrl, "_blank", "noopener,noreferrer");
      window.setTimeout(() => {
        void fetch(`/api/projects/${id}/screenshot`, { method: "POST" })
          .then(() => loadProjects())
          .catch(() => undefined);
      }, 5_000);
    } catch (cause) {
      setStartupError(cause instanceof Error ? cause.message : "Could not start preview.");
      void refreshSessions();
    } finally {
      setBusy(null);
    }
  }

  async function syncProject(id: string) {
    setBusy(id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/projects/${id}/sync`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not sync repository.");
      setNotice(`Synced to ${String(data.sha).slice(0, 7)}.`);
      await loadProjects();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not sync repository.");
    } finally {
      setBusy(null);
    }
  }

  async function removeProject(id: string) {
    if (!window.confirm("Delete this project and permanently remove its sandbox?")) return;
    setBusy(id);
    setError("");
    try {
      const response = await fetch(`/api/projects/${id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete project.");
      setNotice("Project and sandbox deleted.");
      await loadProjects();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete project.");
    } finally {
      setBusy(null);
    }
  }

  async function stop(id: string) {
    setBusy(id);
    setError("");
    try {
      const response = await fetch(`/api/projects/${id}/stop`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not stop sandbox.");
      setNotice("Preview stopped.");
      await loadProjects();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not stop sandbox.");
    } finally {
      setBusy(null);
    }
  }

  async function openTools(project: Project, mode: "terminal" | "files") {
    setToolProject(project);
    setToolMode(mode);
    setTerminalOutput("");
    setSelectedFile("");
    setFileContent("");
    setFileList([]);
    setError("");
    if (mode !== "files") return;

    setFileBusy(true);
    try {
      const response = await fetch(`/api/projects/${project.id}/files`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not list files.");
      setFileList(data.files || []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not list files.");
      setToolProject(null);
    } finally {
      setFileBusy(false);
    }
  }

  async function runTerminal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!toolProject || !command.trim()) return;
    setTerminalBusy(true);
    try {
      const response = await fetch(`/api/projects/${toolProject.id}/terminal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Command failed.");
      setTerminalOutput(
        (current) =>
          current +
          `$ ${command}\n${data.stdout || ""}${data.stderr ? `\n[stderr]\n${data.stderr}` : ""}\n[exit ${data.exitCode}]\n`,
      );
      setCommand("");
    } catch (cause) {
      setTerminalOutput((current) => current + `\n${cause instanceof Error ? cause.message : "Command failed."}\n`);
    } finally {
      setTerminalBusy(false);
    }
  }

  async function openFile(path: string) {
    if (!toolProject) return;
    setFileBusy(true);
    setSelectedFile(path);
    setError("");
    try {
      const response = await fetch(`/api/projects/${toolProject.id}/files?path=${encodeURIComponent(path)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not open file.");
      setFileContent(data.content);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open file.");
    } finally {
      setFileBusy(false);
    }
  }

  async function saveFile() {
    if (!toolProject || !selectedFile) return;
    setFileBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/projects/${toolProject.id}/files`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: selectedFile, content: fileContent }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save file.");
      setNotice(`Saved ${selectedFile}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save file.");
    } finally {
      setFileBusy(false);
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    location.assign("/");
  }

  function openImport() {
    setError("");
    setShowImport(true);
    setSidebarOpen(false);
  }

  const stats = [
    { label: "Saved projects", value: String(projects.length), icon: Box, note: "Repositories in your workspace" },
    { label: "Active previews", value: String(activeCount), icon: TerminalSquare, note: "Running sandbox sessions" },
    { label: "Execution", value: "Isolated", icon: ShieldCheck, note: "Vercel Sandbox microVMs" },
  ];

  return (
    <main className="min-h-screen bg-[#05080c]">
      {/* mobile top bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-white/[0.07] bg-[#05080c]/85 px-4 py-3 backdrop-blur-xl lg:hidden">
        <Link href="/" className="flex items-center gap-2">
          <img src="/logo.svg" alt="" width="26" height="26" className="rounded-lg" />
          <span className="text-[13px] font-semibold text-white">
            repo<span className="text-[#72f5d1]">preview</span>
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setNotificationsOpen((open) => !open)}
            aria-label={`Notifications${unreadNotifications ? `, ${unreadNotifications} unread` : ""}`}
            className="relative grid size-8 place-items-center rounded-lg border border-white/[0.08] text-slate-300"
          >
            <Bell size={14} />
            {unreadNotifications > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-[#72f5d1] px-1 text-[8px] font-bold text-[#04100d]">{unreadNotifications}</span>}
          </button>
          <button
            onClick={openImport}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#72f5d1] px-3 text-[11px] font-semibold text-[#04100d]"
          >
            <Plus size={13} /> Import
          </button>
          <button
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation"
            className="grid size-8 place-items-center rounded-lg border border-white/[0.08] text-slate-300"
          >
            <Menu size={15} />
          </button>
        </div>
      </div>

      {/* sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[256px] flex-col border-r border-white/[0.07] bg-[#070b11]/95 px-4 py-5 backdrop-blur-xl transition-transform duration-300 lg:translate-x-0 lg:bg-[#070b11]/70 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 px-1">
            <img src="/logo.svg" alt="" width="30" height="30" className="rounded-[9px] ring-1 ring-white/10" />
            <span className="text-[14px] font-semibold text-white">
              repo<span className="text-[#72f5d1]">preview</span>
            </span>
            <span className="rounded-full border border-white/10 px-1.5 py-0.5 text-[9px] font-medium text-slate-500">
              Beta
            </span>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
            className="grid size-7 place-items-center rounded-lg text-slate-500 hover:bg-white/5 lg:hidden"
          >
            <X size={14} />
          </button>
        </div>

        <button
          onClick={openImport}
          className="mt-6 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#72f5d1]/25 bg-[#72f5d1]/[0.07] text-[11.5px] font-semibold text-[#72f5d1] transition hover:bg-[#72f5d1]/[0.12]"
        >
          <Plus size={14} /> New project
        </button>

        <p className="mb-2 mt-7 px-2 text-[9px] font-semibold uppercase tracking-[0.18em] text-slate-600">Workspace</p>
        <nav className="space-y-0.5">
          <a
            href="#projects"
            className="flex items-center gap-2.5 rounded-lg bg-white/[0.06] px-2.5 py-2 text-[12.5px] text-white"
          >
            <Box size={15} className="text-[#72f5d1]" /> Projects
            <span className="ml-auto rounded-full bg-white/[0.06] px-1.5 text-[10px] text-slate-400">
              {projects.length}
            </span>
          </a>
          <a
            href="#projects"
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] text-slate-400 transition hover:bg-white/[0.04] hover:text-slate-200"
          >
            <Clock3 size={15} /> Recent
          </a>
          <a
            href="#guides"
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] text-slate-400 transition hover:bg-white/[0.04] hover:text-slate-200"
          >
            <Code2 size={15} /> Platform
          </a>
        </nav>

        <p className="mb-2 mt-7 px-2 text-[9px] font-semibold uppercase tracking-[0.18em] text-slate-600">Manage</p>
        <nav className="space-y-0.5">
          <a
            href="https://github.com/Fiandriananaprime/Repo_preview"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] text-slate-400 transition hover:bg-white/[0.04] hover:text-slate-200"
          >
            <Github size={15} /> GitHub account
          </a>
          <a
            href="/help"
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] text-slate-400 transition hover:bg-white/[0.04] hover:text-slate-200"
          >
            <Settings2 size={15} /> Settings
          </a>
        </nav>

        <div className="mt-auto space-y-3">
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
              <ShieldCheck size={13} className="text-[#72f5d1]" /> Isolated by design
            </div>
            <p className="text-[10.5px] leading-relaxed text-slate-500">
              Every repository runs in its own disposable cloud environment.
            </p>
          </div>
          <div className="flex items-center gap-2.5 border-t border-white/[0.07] pt-3">
            <div className="grid size-8 shrink-0 place-items-center rounded-full bg-[#72f5d1] text-[11px] font-bold text-[#04100d]">
              {initial}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11.5px] font-medium text-slate-200">{userName}</p>
              <p className="text-[10px] text-slate-500">Signed in</p>
            </div>
            <button
              aria-label="Sign out"
              onClick={signOut}
              className="rounded-md p-1.5 text-slate-500 transition hover:bg-white/5 hover:text-white"
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </aside>

      {sidebarOpen && (
        <button
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden"
        />
      )}

      {notificationsOpen && (
        <aside aria-label="Notifications" className="fixed right-4 top-16 z-50 w-[min(92vw,380px)] overflow-hidden rounded-xl border border-white/10 bg-[#0a1017] shadow-2xl lg:right-8 lg:top-16">
          <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
            <div><p className="text-xs font-semibold text-white">Notifications</p><p className="text-[10px] text-slate-500">{unreadNotifications} unread</p></div>
            <div className="flex items-center gap-3"><button onClick={() => void markNotificationsRead()} disabled={!unreadNotifications} className="text-[10px] text-[#72f5d1] disabled:opacity-40">Mark all read</button><button onClick={() => setNotificationsOpen(false)} aria-label="Close notifications" className="text-slate-500 hover:text-white"><X size={14}/></button></div>
          </div>
          <div className="max-h-[min(65vh,520px)] overflow-y-auto">
            {notifications.length === 0 ? <p className="px-4 py-8 text-center text-xs text-slate-500">No notifications yet.</p> : notifications.map((item) => (
              <button key={item.id} onClick={() => { if (!item.read_at) void markNotificationsRead(item.id); if (item.project_id) window.location.assign(`/dashboard/projects/${item.project_id}`); }} className={`block w-full border-b border-white/[0.06] px-4 py-3 text-left hover:bg-white/[0.04] ${item.read_at ? "opacity-70" : "bg-[#72f5d1]/[0.035]"}`}>
                <div className="flex items-start justify-between gap-3"><p className="text-xs font-medium text-slate-200">{item.title}</p>{!item.read_at && <span className="mt-1 size-1.5 shrink-0 rounded-full bg-[#72f5d1]"/>}</div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{item.message}</p>
                <p className="mt-1.5 text-[9px] text-slate-600">{new Date(item.created_at).toLocaleString()}</p>
              </button>
            ))}
          </div>
        </aside>
      )}
      <section className="mx-auto max-w-[1440px] px-5 pb-16 pt-6 sm:px-8 lg:ml-[256px] lg:px-10 lg:pt-9">
        <header className="hidden items-center justify-between lg:flex">
          <div className="flex items-center gap-2 text-[11.5px] text-slate-500">
            Workspace <span className="text-slate-700">/</span> <span className="text-slate-300">Projects</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                ref={searchRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search projects"
                className="h-8 w-[210px] rounded-lg border border-white/[0.08] bg-white/[0.02] pl-8 pr-8 text-[11.5px] text-white outline-none placeholder:text-slate-600 focus:border-[#72f5d1]/40"
              />
              <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-white/[0.08] px-1 font-mono text-[9px] text-slate-600">
                /
              </kbd>
            </div>
            <button
              aria-label={`Notifications${unreadNotifications ? `, ${unreadNotifications} unread` : ""}`}
              onClick={() => setNotificationsOpen((open) => !open)}
              className="relative flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.09] px-2.5 text-[11.5px] text-slate-300 transition hover:bg-white/[0.04]"
            >
              <Bell size={13} />
              {unreadNotifications > 0 && <span className="rounded-full bg-[#72f5d1] px-1.5 py-0.5 text-[9px] font-bold text-[#04100d]">{unreadNotifications}</span>}
            </button>
            <button
              onClick={() => void loadProjects()}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.09] px-2.5 text-[11.5px] text-slate-300 transition hover:bg-white/[0.04]"
            >
              <RefreshCw size={13} /> Refresh
            </button>
            <a
              href="/api/github/install"
              className="flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.09] px-2.5 text-[11.5px] text-slate-300 transition hover:bg-white/[0.04]"
            >
              <Github size={13} /> Connect GitHub App
            </a>
          </div>
        </header>

        <div className="mt-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end lg:mt-12">
          <div>
            <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#72f5d1]/20 bg-[#72f5d1]/[0.05] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#72f5d1]">
              <Sparkles size={10} /> Your cloud dev space
            </div>
            <h1 className="text-[28px] font-semibold tracking-[-0.035em] text-white sm:text-[34px]">
              Projects<span className="text-slate-600">.</span>
            </h1>
            <p className="mt-1.5 max-w-lg text-[12.5px] leading-relaxed text-slate-400">
              Import public or authorized private GitHub repositories, then run them in isolated microVMs with live previews.
            </p>
          </div>
          <button
            onClick={openImport}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#72f5d1] px-4 text-[12px] font-semibold text-[#04100d] transition hover:bg-[#9af9df]"
          >
            <Plus size={15} /> Import repository
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="animate-rise mt-6 flex items-start gap-2 rounded-lg border border-rose-400/20 bg-rose-400/[0.06] p-3 text-[12px] text-rose-200"
          >
            <AlertCircle size={15} className="mt-0.5 shrink-0" /> {error}
          </div>
        )}
        {notice && (
          <div
            role="status"
            className="animate-rise mt-6 flex items-start gap-2 rounded-lg border border-[#72f5d1]/20 bg-[#72f5d1]/[0.06] p-3 text-[12px] text-[#a6f7e2]"
          >
            <Check size={15} className="mt-0.5 shrink-0" /> {notice}
          </div>
        )}

        <div className="mt-7 grid gap-2.5 sm:grid-cols-3">
          {stats.map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-white/[0.07] bg-[#0a1017]/70 p-4 transition hover:border-white/[0.12]"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-400">{item.label}</span>
                <item.icon size={14} className="text-slate-600" />
              </div>
              <div className="mt-2.5 text-[23px] font-semibold leading-none text-white">{item.value}</div>
              <p className="mt-1.5 text-[10.5px] text-slate-600">{item.note}</p>
            </div>
          ))}
        </div>

        <div id="projects" className="mt-9 scroll-mt-24">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[13.5px] font-semibold text-slate-100">Your repositories</h2>
              <p className="mt-0.5 text-[11.5px] text-slate-500">
                Public GitHub repositories imported into your account.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label="Filter projects by preview status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as "all" | "running" | "stopped")} className="rounded-lg border border-white/[0.08] bg-[#0a1017] px-2.5 py-1.5 text-[10px] text-slate-300 outline-none">
                <option value="all">All statuses</option>
                <option value="running">Running</option>
                <option value="stopped">Stopped / idle</option>
              </select>
              <select aria-label="Sort projects" value={sortBy} onChange={(event) => setSortBy(event.target.value as "recent" | "name-asc" | "name-desc")} className="rounded-lg border border-white/[0.08] bg-[#0a1017] px-2.5 py-1.5 text-[10px] text-slate-300 outline-none">
                <option value="recent">Recently imported</option>
                <option value="name-asc">Name A–Z</option>
                <option value="name-desc">Name Z–A</option>
              </select>
              <span className="rounded-full border border-white/[0.08] px-2.5 py-1 text-[10px] text-slate-500">
                {visibleProjects.length} / {projects.length} projects
              </span>
            </div>
          </div>

          {loading ? (
            <div className="mt-4 flex min-h-[220px] items-center justify-center rounded-2xl border border-white/[0.07] text-[12px] text-slate-500">
              <LoaderCircle size={15} className="mr-2 animate-spin" /> Loading projects…
            </div>
          ) : projects.length === 0 ? (
            <div className="mt-4 flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.12] bg-[radial-gradient(ellipse_at_50%_0%,rgba(114,245,209,.05),transparent_65%)] px-6 py-12 text-center">
              <div className="relative mb-5 grid size-[62px] place-items-center rounded-2xl border border-[#72f5d1]/20 bg-[#72f5d1]/[0.06] text-[#72f5d1]">
                <Github size={25} />
                <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-[#72f5d1] text-[#04100d]">
                  <Plus size={12} />
                </span>
              </div>
              <h3 className="text-[15px] font-semibold text-slate-100">Your workspace is empty</h3>
              <p className="mt-2 max-w-sm text-[12px] leading-relaxed text-slate-500">
                Import a public GitHub repository to clone it into an isolated sandbox, install dependencies,
                and open a live preview.
              </p>
              <button
                onClick={openImport}
                className="mt-5 inline-flex items-center gap-1.5 rounded-lg border border-[#72f5d1]/25 bg-[#72f5d1]/[0.08] px-4 py-2.5 text-[11.5px] font-semibold text-[#72f5d1] transition hover:bg-[#72f5d1]/[0.14]"
              >
                <Plus size={14} /> Import your first project
              </button>
              <p className="mt-4 text-[10px] text-slate-600">
                Public repositories work immediately · Private repositories require the GitHub App connection.
              </p>
            </div>
          ) : visibleProjects.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-white/[0.07] px-6 py-12 text-center text-[12px] text-slate-500">
              No project matches “{query}”.
            </div>
          ) : (
            <div className="mt-4 grid gap-2.5 xl:grid-cols-2">
              {visibleProjects.map((project) => {
                const session = project.sandbox_sessions?.[0];
                const running = session?.status === "running";
                const isBusy = busy === project.id;
                return (
                  <article
                    key={project.id}
                    className="rounded-xl border border-white/[0.08] bg-[#0a1017]/70 p-5 transition hover:border-[#72f5d1]/20"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="grid size-10 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-[#72f5d1]">
                          <Github size={19} />
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-[13px] font-semibold text-white">{project.name}</h3>
                          <a
                            href={project.repository_url}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-0.5 block truncate text-[11px] text-slate-500 hover:text-slate-300"
                          >
                            {project.repository_owner}/{project.repository_name}
                          </a>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-1 text-[9px] ${
                          running ? "bg-[#72f5d1]/10 text-[#72f5d1]" : "bg-white/[0.06] text-slate-400"
                        }`}
                      >
                        {running ? "Preview running" : session?.status || "Imported"}
                      </span>
                    </div>

                    <div className="mt-4 flex items-center gap-2 text-[10px] text-slate-500">
                      <GitBranch size={12} /> {project.default_branch}
                      <span>·</span>
                      Imported {new Date(project.created_at).toLocaleDateString()}
                    </div>
                    <div className="mt-4 overflow-hidden rounded-lg border border-white/[0.07] bg-[#080d12]">
                      {project.thumbnail_url ? (
                        <img
                          src={project.thumbnail_url}
                          alt={`Latest screenshot of ${project.name}`}
                          loading="lazy"
                          className="aspect-[16/9] w-full object-cover object-top"
                          onError={(event) => { event.currentTarget.style.display = "none"; }}
                        />
                      ) : (
                        <div className="grid aspect-[16/9] place-items-center text-[10px] text-slate-600">
                          A preview screenshot will appear here after the first capture.
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link href={`/dashboard/projects/${project.id}`} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#72f5d1]/25 bg-[#72f5d1]/[0.06] px-2.5 text-[11px] text-[#72f5d1] transition hover:bg-[#72f5d1]/[0.12]">Manage <ChevronRight size={11} /></Link>
                      {running && session?.preview_url ? (
                        <a
                          href={session.preview_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#72f5d1] px-3 text-[11px] font-semibold text-[#04100d] transition hover:bg-[#9af9df]"
                        >
                          Open preview <ExternalLink size={12} />
                        </a>
                      ) : (
                        <button
                          disabled={isBusy}
                          onClick={() => void preview(project.id)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#72f5d1] px-3 text-[11px] font-semibold text-[#04100d] transition hover:bg-[#9af9df] disabled:opacity-50"
                        >
                          <Play size={12} /> {isBusy ? "Starting…" : "Install & start preview"}
                        </button>
                      )}
                      {running && (
                        <button
                          disabled={isBusy}
                          onClick={() => void stop(project.id)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-[11px] text-slate-300 transition hover:bg-white/[0.04] disabled:opacity-50"
                        >
                          <Square size={11} /> Stop
                        </button>
                      )}
                      <button
                        onClick={() => void openTools(project, "terminal")}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-[11px] text-slate-300 transition hover:bg-white/[0.04]"
                      >
                        <TerminalSquare size={11} /> Terminal
                      </button>
                      <button
                        onClick={() => void openTools(project, "files")}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-[11px] text-slate-300 transition hover:bg-white/[0.04]"
                      >
                        <Code2 size={11} /> Files
                      </button>
                      <button
                        disabled={isBusy}
                        onClick={() => void syncProject(project.id)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-[11px] text-slate-300 transition hover:bg-white/[0.04] disabled:opacity-50"
                      >
                        <RefreshCw size={11} /> Sync
                      </button>
                      <button
                        disabled={isBusy}
                        onClick={() => void removeProject(project.id)}
                        aria-label={`Delete ${project.name}`}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-400/20 px-2.5 text-[11px] text-rose-300 transition hover:bg-rose-400/[0.06] disabled:opacity-50"
                      >
                        <Trash2 size={11} /> Delete
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <div id="guides" className="mt-7 grid scroll-mt-24 gap-2.5 md:grid-cols-3">
          {guides.map((item) => (
            <div
              key={item.title}
              className="flex gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 transition hover:border-white/[0.12]"
            >
              <item.icon size={16} className="mt-0.5 shrink-0 text-[#72f5d1]" />
              <div>
                <p className="text-[11.5px] font-medium text-slate-200">{item.title}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-5 text-[10px] text-slate-600">
          <span>Repo Preview · Early access</span>
          <span className="flex gap-4">
            <a href="/help" className="hover:text-slate-300">
              Help
            </a>
            <a
              href="https://github.com/Fiandriananaprime/Repo_preview"
              target="_blank"
              rel="noreferrer"
              className="hover:text-slate-300"
            >
              Source
            </a>
            <a
              href="https://github.com/Fiandriananaprime/Repo_preview/blob/main/LICENSE"
              target="_blank"
              rel="noreferrer"
              className="hover:text-slate-300"
            >
              Apache-2.0
            </a>
          </span>
        </footer>
      </section>

      {toolProject && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-label={`${toolProject.name} project tools`}
            className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#101720] shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div>
                <p className="text-sm font-semibold text-white">{toolProject.name}</p>
                <p className="mt-1 text-[10px] text-slate-500">
                  {toolMode === "terminal"
                    ? "Sandbox terminal · 30-second command limit"
                    : "Project files · text files up to 200 KB"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setToolMode("terminal")}
                  className={`rounded-lg px-3 py-2 text-xs ${
                    toolMode === "terminal" ? "bg-[#72f5d1]/10 text-[#72f5d1]" : "text-slate-400"
                  }`}
                >
                  Terminal
                </button>
                <button
                  onClick={() => {
                    setToolMode("files");
                    void openTools(toolProject, "files");
                  }}
                  className={`rounded-lg px-3 py-2 text-xs ${
                    toolMode === "files" ? "bg-[#72f5d1]/10 text-[#72f5d1]" : "text-slate-400"
                  }`}
                >
                  Files
                </button>
                <button
                  aria-label="Close"
                  onClick={() => setToolProject(null)}
                  className="rounded-lg p-2 text-slate-400"
                >
                  <X size={16} />
                </button>
              </div>
            </header>
            {error && <p role="alert" className="border-b border-rose-400/20 px-5 py-2 text-xs text-rose-200">{error}</p>}
            {toolMode === "terminal" ? (
              <div className="flex min-h-[420px] flex-col">
                <pre className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap bg-[#080d12] p-5 font-mono text-xs leading-relaxed text-slate-300">
                  {terminalOutput || "Run a command inside this isolated project sandbox."}
                </pre>
                <form onSubmit={runTerminal} className="flex gap-2 border-t border-white/10 p-4">
                  <span className="self-center font-mono text-sm text-[#72f5d1]">$</span>
                  <input
                    value={command}
                    onChange={(event) => setCommand(event.target.value)}
                    placeholder="npm run build"
                    className="h-10 min-w-0 flex-1 rounded-lg border border-white/10 bg-[#080d12] px-3 font-mono text-xs text-white outline-none"
                  />
                  <button
                    disabled={terminalBusy || !command.trim()}
                    className="rounded-lg bg-[#72f5d1] px-4 text-xs font-bold text-[#07110f] disabled:opacity-50"
                  >
                    {terminalBusy ? "Running…" : "Run"}
                  </button>
                </form>
              </div>
            ) : (
              <div className="grid min-h-[480px] flex-1 grid-cols-[220px_1fr] overflow-hidden">
                <aside className="overflow-auto border-r border-white/10 p-3">
                  <p className="mb-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Files</p>
                  {fileBusy && !fileList.length ? (
                    <p className="text-xs text-slate-500">Loading…</p>
                  ) : (
                    fileList.map((path) => (
                      <button
                        key={path}
                        onClick={() => void openFile(path)}
                        className={`block w-full truncate rounded-md px-2 py-1.5 text-left font-mono text-[10px] ${
                          selectedFile === path
                            ? "bg-[#72f5d1]/10 text-[#72f5d1]"
                            : "text-slate-400 hover:bg-white/5"
                        }`}
                      >
                        {path}
                      </button>
                    ))
                  )}
                </aside>
                <div className="flex min-w-0 flex-col">
                  {selectedFile ? (
                    <>
                      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
                        <span className="truncate text-xs text-slate-300">{selectedFile}</span>
                        <button
                          onClick={() => void saveFile()}
                          disabled={fileBusy}
                          className="rounded-md bg-[#72f5d1] px-3 py-1.5 text-[10px] font-bold text-[#07110f] disabled:opacity-50"
                        >
                          Save
                        </button>
                      </div>
                      <textarea
                        value={fileContent}
                        onChange={(event) => setFileContent(event.target.value)}
                        spellCheck={false}
                        className="min-h-[420px] flex-1 resize-none bg-[#080d12] p-4 font-mono text-xs leading-relaxed text-slate-200 outline-none"
                      />
                      {fileBusy && <p className="px-4 py-2 text-[10px] text-slate-500">Working…</p>}
                    </>
                  ) : (
                    <p className="p-6 text-xs text-slate-500">Select a file to view or edit it.</p>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {showImport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowImport(false);
          }}
        >
          <form
            onSubmit={importRepository}
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-title"
            className="animate-rise w-full max-w-[480px] overflow-hidden rounded-2xl border border-white/10 bg-[#0b1219] shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-white/[0.06] p-5">
              <div className="flex gap-3">
                <div className="grid size-9 place-items-center rounded-xl bg-[#72f5d1]/10 text-[#72f5d1]">
                  <Github size={17} />
                </div>
                <div>
                  <h2 id="import-title" className="text-[15px] font-semibold text-white">
                    Import a repository
                  </h2>
                  <p className="mt-0.5 text-[11.5px] text-slate-400">Paste a public repository URL, or connect the GitHub App first for a private repository.</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowImport(false)}
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white/5 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5">
              <label htmlFor="repo-url" className="block text-[11.5px] font-medium text-slate-300">
                GitHub repository URL
              </label>
              <input
                id="repo-url"
                required
                type="url"
                value={repoUrl}
                onChange={(event) => setRepoUrl(event.target.value)}
                placeholder="https://github.com/owner/repository"
                autoComplete="off"
                spellCheck={false}
                className="mt-2 h-11 w-full rounded-lg border border-white/10 bg-[#070c12] px-3 font-mono text-[12px] text-white outline-none placeholder:text-slate-600 focus:border-[#72f5d1]/50 focus:ring-2 focus:ring-[#72f5d1]/10"
              />
              <div className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-slate-500">
                <Check size={13} className="mt-0.5 shrink-0 text-[#72f5d1]" />
                Public repositories only. Code is not executed until you explicitly start a preview.
              </div>
              <button
                disabled={busy === "import"}
                type="submit"
                className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#72f5d1] text-[12px] font-semibold text-[#04100d] transition hover:bg-[#9af9df] disabled:cursor-wait disabled:opacity-60"
              >
                {busy === "import" ? <LoaderCircle size={14} className="animate-spin" /> : null}
                {busy === "import" ? "Importing…" : "Import repository"}
                {busy !== "import" && <ArrowUpRight size={13} />}
              </button>
              <p className="mt-3 text-center text-[10px] leading-relaxed text-slate-600">
                Import clones the repository into an isolated sandbox. Private repositories are not supported yet.
              </p>
            </div>
          </form>
        </div>
      )}

      <PreviewStartupDialog
        open={Boolean(startup)}
        projectName={startup?.projectName ?? ""}
        stage={projects.find((item) => item.id === startup?.projectId)?.sandbox_sessions?.[0]?.startup_stage ?? null}
        error={startupError}
        onClose={() => {
          setStartup(null);
          setStartupError("");
        }}
        onRetry={startupError ? () => {
          const id = startup?.projectId;
          setStartup(null);
          setStartupError("");
          if (id) void preview(id);
        } : undefined}
      />
    </main>
  );
}
