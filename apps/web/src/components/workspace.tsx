"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Box, Clock3, Code2, Github, GitBranch, LogOut, Play, Plus, RefreshCw, ShieldCheck, Square, TerminalSquare, X, ExternalLink, AlertCircle, Trash2 } from "lucide-react";

type Project = { id:string; name:string; repository_url:string; repository_owner:string; repository_name:string; default_branch:string; created_at:string; sandbox_sessions?:{id:string;status:string;preview_url:string|null}[] };

export function Workspace({userName}:{userName:string}) {
 const supabase=createClient();
 const [projects,setProjects]=useState<Project[]>([]);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState<string|null>(null);
 const [showImport,setShowImport]=useState(false);
 const [repoUrl,setRepoUrl]=useState("");
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [toolProject,setToolProject]=useState<Project|null>(null);
 const [toolMode,setToolMode]=useState<"terminal"|"files">("terminal");
 const [command,setCommand]=useState("");
 const [terminalOutput,setTerminalOutput]=useState("");
 const [terminalBusy,setTerminalBusy]=useState(false);
 const [fileList,setFileList]=useState<string[]>([]);
 const [selectedFile,setSelectedFile]=useState("");
 const [fileContent,setFileContent]=useState("");
 const [fileBusy,setFileBusy]=useState(false);
 const loadProjects=useCallback(async()=>{
  setLoading(true);setError("");
  try {const response=await fetch("/api/projects",{cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Unable to load projects.");setProjects(data.projects||[]);}
  catch(e){setError(e instanceof Error?e.message:"Unable to load projects.");}
  finally{setLoading(false);}
 },[]);
 useEffect(()=>{void loadProjects();},[loadProjects]);
 async function importRepository(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy("import");setError("");setNotice("");
  try{const response=await fetch("/api/projects",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({repositoryUrl:repoUrl})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Import failed.");setRepoUrl("");setShowImport(false);setNotice("Repository imported into an isolated sandbox.");await loadProjects();}
  catch(e){setError(e instanceof Error?e.message:"Import failed.");}finally{setBusy(null);}
 }
 async function preview(id:string){
  setBusy(id);setError("");setNotice("");
  try{const response=await fetch(`/api/projects/${id}/preview`,{method:"POST"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not start preview.");setNotice("Preview started.");await loadProjects();if(data.previewUrl)window.open(data.previewUrl,"_blank","noopener,noreferrer");}
  catch(e){setError(e instanceof Error?e.message:"Could not start preview.");}finally{setBusy(null);}
 }
 async function syncProject(id:string){
  setBusy(id);setError("");setNotice("");
  try{const response=await fetch(`/api/projects/${id}/sync`,{method:"POST"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not sync repository.");setNotice(`Synced to ${String(data.sha).slice(0,7)}.`);await loadProjects();}
  catch(e){setError(e instanceof Error?e.message:"Could not sync repository.");}finally{setBusy(null);}
 }
 async function removeProject(id:string){
  if(!window.confirm("Delete this project and permanently remove its sandbox?"))return;
  setBusy(id);setError("");
  try{const response=await fetch(`/api/projects/${id}`,{method:"DELETE"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not delete project.");setNotice("Project and sandbox deleted.");await loadProjects();}
  catch(e){setError(e instanceof Error?e.message:"Could not delete project.");}finally{setBusy(null);}
 }
 async function openTools(project:Project,mode:"terminal"|"files"){
  setToolProject(project);setToolMode(mode);setTerminalOutput("");setSelectedFile("");setFileContent("");
  if(mode==="files"){
   setFileBusy(true);
   try{const response=await fetch(`/api/projects/${project.id}/files`);const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not list files.");setFileList(data.files||[]);}
   catch(e){setError(e instanceof Error?e.message:"Could not list files.");setToolProject(null);}
   finally{setFileBusy(false);}
  }
 }
 async function runTerminal(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();if(!toolProject||!command.trim())return;setTerminalBusy(true);
  try{const response=await fetch(`/api/projects/${toolProject.id}/terminal`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({command})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Command failed.");setTerminalOutput((current)=>current+`$ ${command}\\n${data.stdout||""}${data.stderr?`\\n[stderr]\\n${data.stderr}`:""}\\n[exit ${data.exitCode}]\\n`);setCommand("");}
  catch(e){setTerminalOutput((current)=>current+`\\n${e instanceof Error?e.message:"Command failed."}\\n`);}
  finally{setTerminalBusy(false);}
 }
 async function openFile(path:string){
  if(!toolProject)return;setFileBusy(true);setSelectedFile(path);
  try{const response=await fetch(`/api/projects/${toolProject.id}/files?path=${encodeURIComponent(path)}`);const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not open file.");setFileContent(data.content);}
  catch(e){setError(e instanceof Error?e.message:"Could not open file.");}
  finally{setFileBusy(false);}
 }
 async function saveFile(){
  if(!toolProject||!selectedFile)return;setFileBusy(true);
  try{const response=await fetch(`/api/projects/${toolProject.id}/files`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({path:selectedFile,content:fileContent})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not save file.");setNotice(`Saved ${selectedFile}.`);}
  catch(e){setError(e instanceof Error?e.message:"Could not save file.");}
  finally{setFileBusy(false);}
 }
 async function stop(id:string){
  setBusy(id);setError("");
  try{const response=await fetch(`/api/projects/${id}/stop`,{method:"POST"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not stop sandbox.");setNotice("Preview stopped.");await loadProjects();}
  catch(e){setError(e instanceof Error?e.message:"Could not stop sandbox.");}finally{setBusy(null);}
 }
 return <main className="min-h-screen">
  <aside className="fixed inset-y-0 left-0 z-20 hidden w-[248px] border-r border-white/[0.07] bg-[#090d13]/90 px-5 py-6 backdrop-blur-xl lg:flex lg:flex-col">
   <Link href="/" className="flex items-center gap-3 px-1"><img src="/logo.svg" alt="Repo Preview" width="36" height="36"/><span className="text-[15px] font-semibold">repo<span className="text-[#72f5d1]">preview</span></span><span className="ml-auto rounded-md border border-white/10 px-1.5 py-0.5 text-[9px] text-slate-500">BETA</span></Link>
   <p className="mb-3 mt-11 px-2 text-[10px] font-semibold uppercase tracking-[.18em] text-slate-600">Workspace</p>
   <nav className="space-y-1"><a className="flex items-center gap-3 rounded-lg bg-white/[0.07] px-3 py-2.5 text-sm text-white" href="#"><Box size={16} className="text-[#72f5d1]"/>Projects <span className="ml-auto text-xs text-slate-500">{projects.length}</span></a><a className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-400" href="#projects"><Clock3 size={16}/>Recent</a></nav>
   <div className="mt-auto rounded-xl border border-white/[0.08] bg-white/[0.025] p-3.5"><div className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-300"><ShieldCheck size={14} className="text-[#72f5d1]"/>Isolated execution</div><p className="text-[11px] leading-relaxed text-slate-500">Repository commands run in dedicated Vercel Sandbox microVMs.</p></div>
   <div className="mt-5 flex items-center gap-3 border-t border-white/[0.07] pt-4"><div className="grid size-8 place-items-center rounded-full bg-teal-300 text-xs font-bold text-slate-950">{userName.slice(0,1).toUpperCase()}</div><div className="min-w-0 flex-1"><p className="truncate text-xs font-medium text-slate-200">{userName}</p><p className="text-[10px] text-slate-500">Signed in</p></div><button aria-label="Sign out" onClick={async()=>{await supabase.auth.signOut();location.assign("/");}} className="rounded-md p-1.5 text-slate-500 hover:bg-white/5"><LogOut size={14}/></button></div>
  </aside>
  <section className="mx-auto max-w-[1440px] px-5 pb-16 pt-7 sm:px-8 lg:ml-[248px] lg:px-12 lg:pt-10">
   <header className="flex items-center justify-between"><div className="flex items-center gap-2 text-xs text-slate-500">Workspace <span className="text-slate-700">/</span><span className="text-slate-300">Projects</span></div><button onClick={()=>void loadProjects()} className="flex items-center gap-2 rounded-lg border border-white/[0.09] px-3 py-2 text-xs text-slate-300"><RefreshCw size={14}/>Refresh</button></header>
   <div className="mt-14 flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#72f5d1]/20 bg-[#72f5d1]/[0.06] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[.14em] text-[#72f5d1]"><Code2 size={12}/>Cloud development workspace</div><h1 className="text-3xl font-semibold tracking-[-.04em] text-white sm:text-[38px]">Projects<span className="text-slate-600">.</span></h1><p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-400">Import public GitHub repositories, install dependencies in isolated microVMs, and open live previews.</p></div><button onClick={()=>{setError("");setShowImport(true);}} className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#72f5d1] px-4 text-xs font-bold text-[#07110f]"><Plus size={16}/>Import repository</button></div>
   {error&&<div role="alert" className="mt-6 flex gap-2 rounded-lg border border-rose-400/20 bg-rose-400/[0.06] p-3 text-xs text-rose-200"><AlertCircle size={15}/>{error}</div>}
   {notice&&<div className="mt-6 rounded-lg border border-[#72f5d1]/20 bg-[#72f5d1]/[0.06] p-3 text-xs text-[#a6f7e2]">{notice}</div>}
   <div className="mt-9 grid gap-3 sm:grid-cols-3">{[{label:"Saved projects",value:String(projects.length),icon:Box,note:"Repositories in your workspace"},{label:"Active previews",value:String(projects.filter(p=>p.sandbox_sessions?.some(s=>s.status==="running")).length),icon:TerminalSquare,note:"Running sandbox sessions"},{label:"Execution",value:"Isolated",icon:ShieldCheck,note:"Vercel Sandbox microVMs"}].map(x=><div key={x.label} className="rounded-xl border border-white/[0.07] bg-[#0d1219]/80 p-4"><div className="flex items-center justify-between"><span className="text-xs text-slate-400">{x.label}</span><x.icon size={15} className="text-slate-500"/></div><div className="mt-3 text-[25px] font-semibold text-white">{x.value}</div><p className="mt-1 text-[11px] text-slate-600">{x.note}</p></div>)}</div>
   <div id="projects" className="mt-11"><h2 className="text-sm font-semibold text-slate-100">Your repositories</h2><p className="mt-1 text-xs text-slate-500">Public GitHub repositories imported into your account.</p></div>
   {loading?<div className="mt-5 rounded-xl border border-white/[0.07] p-12 text-center text-xs text-slate-500">Loading projects…</div>:projects.length===0?<div className="mt-5 flex min-h-[270px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.12] px-6 py-12 text-center"><Github size={30} className="mb-5 text-[#72f5d1]"/><h3 className="text-base font-semibold text-slate-100">Your workspace is empty</h3><p className="mt-2 max-w-sm text-xs text-slate-500">Import a public GitHub repository to clone it into an isolated sandbox.</p><button onClick={()=>setShowImport(true)} className="mt-5 inline-flex items-center gap-2 rounded-lg border border-[#72f5d1]/25 bg-[#72f5d1]/[0.08] px-4 py-2.5 text-xs font-semibold text-[#72f5d1]"><Plus size={14}/>Import your first project</button></div>:<div className="mt-5 grid gap-3 xl:grid-cols-2">{projects.map(p=>{const s=p.sandbox_sessions?.[0];const running=s?.status==="running";return <article key={p.id} className="rounded-xl border border-white/[0.08] bg-[#0d1219]/80 p-5"><div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><div className="grid size-10 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-[#72f5d1]"><Github size={19}/></div><div className="min-w-0"><h3 className="truncate text-sm font-semibold text-white">{p.name}</h3><a href={p.repository_url} target="_blank" rel="noreferrer" className="mt-1 block truncate text-[11px] text-slate-500">{p.repository_owner}/{p.repository_name}</a></div></div><span className={`shrink-0 rounded-full px-2 py-1 text-[9px] ${running?"bg-emerald-400/10 text-emerald-300":"bg-white/[0.06] text-slate-400"}`}>{running?"Preview running":s?.status||"Imported"}</span></div><div className="mt-4 flex items-center gap-2 text-[10px] text-slate-500"><GitBranch size={12}/>{p.default_branch}<span>·</span>Imported {new Date(p.created_at).toLocaleDateString()}</div><div className="mt-5 flex gap-2">{running&&s?.preview_url?<a href={s.preview_url} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#72f5d1] px-3 text-[11px] font-bold text-[#07110f]">Open preview <ExternalLink size={13}/></a>:<button disabled={busy===p.id} onClick={()=>void preview(p.id)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#72f5d1] px-3 text-[11px] font-bold text-[#07110f] disabled:opacity-50"><Play size={13}/>{busy===p.id?"Starting…":"Install & start preview"}</button>}{running&&<button disabled={busy===p.id} onClick={()=>void stop(p.id)} className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 px-3 text-[11px] text-slate-300"><Square size={12}/>Stop</button>}<button onClick={()=>void openTools(p,"terminal")} className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 px-3 text-[11px] text-slate-300"><TerminalSquare size={12}/>Terminal</button><button onClick={()=>void openTools(p,"files")} className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 px-3 text-[11px] text-slate-300"><Code2 size={12}/>Files</button><button disabled={busy===p.id} onClick={()=>void syncProject(p.id)} className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 px-3 text-[11px] text-slate-300 disabled:opacity-50"><RefreshCw size={12}/>Sync</button><button disabled={busy===p.id} onClick={()=>void removeProject(p.id)} aria-label={`Delete ${p.name}`} className="inline-flex h-9 items-center gap-2 rounded-lg border border-rose-400/20 px-3 text-[11px] text-rose-300 disabled:opacity-50"><Trash2 size={12}/>Delete</button></div></article>})}</div>}
   <div className="mt-8 grid gap-3 md:grid-cols-3">{[{icon:ShieldCheck,title:"Isolated execution",desc:"Project commands run in a dedicated microVM."},{icon:GitBranch,title:"Public GitHub import",desc:"Private repositories need a GitHub App authorization."},{icon:TerminalSquare,title:"Live preview",desc:"Development servers are exposed through a sandbox URL."}].map(x=><div key={x.title} className="flex gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4"><x.icon size={17} className="mt-0.5 shrink-0 text-[#72f5d1]"/><div><p className="text-xs font-medium text-slate-200">{x.title}</p><p className="mt-1 text-[11px] leading-relaxed text-slate-500">{x.desc}</p></div></div>)}</div>
   <footer className="mt-12 flex justify-between border-t border-white/[0.06] pt-5 text-[10px] text-slate-600"><span>Repo Preview · Early access</span><span className="flex gap-3"><a href="/help">Help</a><a href="https://github.com/Fiandriananaprime/Repo_preview" target="_blank" rel="noreferrer">Source</a></span></footer>
  </section>
  {toolProject&&<div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"><section className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#101720] shadow-2xl"><header className="flex items-center justify-between border-b border-white/10 px-5 py-4"><div><p className="text-sm font-semibold text-white">{toolProject.name}</p><p className="mt-1 text-[10px] text-slate-500">{toolMode==="terminal"?"Sandbox terminal · 30-second command limit":"Project files · text files up to 200 KB"}</p></div><div className="flex items-center gap-2"><button onClick={()=>setToolMode("terminal")} className={`rounded-lg px-3 py-2 text-xs ${toolMode==="terminal"?"bg-[#72f5d1]/10 text-[#72f5d1]":"text-slate-400"}`}>Terminal</button><button onClick={()=>{setToolMode("files");void openTools(toolProject,"files");}} className={`rounded-lg px-3 py-2 text-xs ${toolMode==="files"?"bg-[#72f5d1]/10 text-[#72f5d1]":"text-slate-400"}`}>Files</button><button aria-label="Close" onClick={()=>setToolProject(null)} className="rounded-lg p-2 text-slate-400"><X size={16}/></button></div></header>{toolMode==="terminal"?<div className="flex min-h-[420px] flex-col"><pre className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap bg-[#080d12] p-5 font-mono text-xs leading-relaxed text-slate-300">{terminalOutput||"Run a command inside this isolated project sandbox."}</pre><form onSubmit={runTerminal} className="flex gap-2 border-t border-white/10 p-4"><span className="self-center font-mono text-sm text-[#72f5d1]">$</span><input value={command} onChange={e=>setCommand(e.target.value)} placeholder="npm run build" className="h-10 min-w-0 flex-1 rounded-lg border border-white/10 bg-[#080d12] px-3 font-mono text-xs text-white outline-none"/><button disabled={terminalBusy||!command.trim()} className="rounded-lg bg-[#72f5d1] px-4 text-xs font-bold text-[#07110f] disabled:opacity-50">{terminalBusy?"Running…":"Run"}</button></form></div>:<div className="grid min-h-[480px] flex-1 grid-cols-[220px_1fr] overflow-hidden"><aside className="overflow-auto border-r border-white/10 p-3"><p className="mb-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Files</p>{fileBusy&&!fileList.length?<p className="text-xs text-slate-500">Loading…</p>:fileList.map(path=><button key={path} onClick={()=>void openFile(path)} className={`block w-full truncate rounded-md px-2 py-1.5 text-left font-mono text-[10px] ${selectedFile===path?"bg-[#72f5d1]/10 text-[#72f5d1]":"text-slate-400 hover:bg-white/5"}`}>{path}</button>)}</aside><div className="flex min-w-0 flex-col">{selectedFile?<><div className="flex items-center justify-between border-b border-white/10 px-4 py-2"><span className="truncate text-xs text-slate-300">{selectedFile}</span><button onClick={()=>void saveFile()} disabled={fileBusy} className="rounded-md bg-[#72f5d1] px-3 py-1.5 text-[10px] font-bold text-[#07110f] disabled:opacity-50">Save</button></div><textarea value={fileContent} onChange={e=>setFileContent(e.target.value)} spellCheck={false} className="min-h-[420px] flex-1 resize-none bg-[#080d12] p-4 font-mono text-xs leading-relaxed text-slate-200 outline-none"/>{fileBusy&&<p className="px-4 py-2 text-[10px] text-slate-500">Working…</p>}</>:<p className="p-6 text-xs text-slate-500">Select a file to view or edit it.</p>}</div></div>}</section></div>}
  {showImport&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={e=>{if(e.target===e.currentTarget)setShowImport(false);}}><form onSubmit={importRepository} className="w-full max-w-[480px] rounded-2xl border border-white/10 bg-[#101720] p-6 shadow-2xl"><div className="flex items-start justify-between"><div><div className="mb-2 grid size-9 place-items-center rounded-xl bg-[#72f5d1]/10 text-[#72f5d1]"><Github size={18}/></div><h2 className="text-lg font-semibold text-white">Import a repository</h2><p className="mt-1 text-xs text-slate-400">Paste the URL of a public GitHub repository.</p></div><button type="button" aria-label="Close" onClick={()=>setShowImport(false)} className="rounded-lg p-2 text-slate-500"><X size={16}/></button></div><label htmlFor="repo-url" className="mt-6 block text-xs font-medium text-slate-300">GitHub repository URL</label><input id="repo-url" required type="url" value={repoUrl} onChange={e=>setRepoUrl(e.target.value)} placeholder="https://github.com/owner/repository" className="mt-2 h-11 w-full rounded-lg border border-white/10 bg-[#090e14] px-3 text-sm text-white outline-none placeholder:text-slate-600"/><p className="mt-2 text-[11px] text-slate-500">Public repositories only. Code is not executed until you explicitly start a preview.</p><button disabled={busy==="import"} type="submit" className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#72f5d1] text-xs font-bold text-[#07110f] disabled:opacity-50">{busy==="import"?"Importing…":"Import repository"} <Plus size={14}/></button></form></div>}
 </main>;
}
