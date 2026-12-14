import { NextResponse } from "next/server";
import { Sandbox } from "@vercel/sandbox";
import { getOwnedProject } from "@/lib/project-sandbox";
import { allowRequest } from "@/lib/request-guard";
import { extendSandboxTimeout, PREVIEW_IDLE_TIMEOUT_MS, previewNetworkPolicy, screenshotNetworkPolicy } from "@/lib/sandbox";

export const runtime = "nodejs";
export const maxDuration = 60;
const SCREENSHOT_PATH = "/tmp/repo-preview-screenshot.png";
const SCREENSHOT_BUCKET = "project-screenshots";

export async function GET(_request: Request, context: { params: Promise<{ id: string; previewId: string }> }) {
  const { id, previewId } = await context.params;
  const access = await getOwnedProject(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });
  if (!(await allowRequest(access.userId, "branch-screenshot-read", 30, 60_000))) return NextResponse.json({ error: "Too many screenshot requests." }, { status: 429 });
  const { data: preview } = await access.supabase.from("project_previews")
    .select("id,sandbox_name").eq("id", previewId).eq("project_id", id).single();
  if (!preview) return NextResponse.json({ error: "Branch preview not found." }, { status: 404 });
  const { data: storedImage } = await access.supabase.storage.from(SCREENSHOT_BUCKET).download(`${id}/branches/${previewId}/latest.png`);
  if (storedImage) {
    const bytes = new Uint8Array(await storedImage.arrayBuffer());
    return new Response(bytes, { headers: { "Content-Type": "image/png", "Content-Length": String(bytes.byteLength), "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  }
  try {
    const sandbox = await Sandbox.get({ name: preview.sandbox_name });
    const resumed = await sandbox.runCommand({ cmd: "true", args: [], timeoutMs: 5_000 });
    if (resumed.exitCode !== 0) return NextResponse.json({ error: "Could not resume branch Sandbox." }, { status: 502 });
    await extendSandboxTimeout(sandbox);
    const image = await sandbox.readFileToBuffer({ path: SCREENSHOT_PATH });
    if (!image) return NextResponse.json({ error: "No screenshot has been captured yet." }, { status: 404 });
    return new Response(new Uint8Array(image), {
      headers: { "Content-Type": "image/png", "Content-Length": String(image.byteLength), "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return NextResponse.json({ error: "No screenshot is available yet." }, { status: 404 });
  }
}

export async function POST(_request: Request, context: { params: Promise<{ id: string; previewId: string }> }) {
  const { id, previewId } = await context.params;
  const access = await getOwnedProject(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });
  if (!(await allowRequest(access.userId, "branch-screenshot-capture", 3, 60_000))) return NextResponse.json({ error: "Too many screenshot captures. Try again later." }, { status: 429 });
  const { data: preview } = await access.supabase.from("project_previews")
    .select("id,sandbox_name,status,preview_port").eq("id", previewId).eq("project_id", id).single();
  if (!preview) return NextResponse.json({ error: "Branch preview not found." }, { status: 404 });
  if (preview.status !== "running" || !preview.preview_port) return NextResponse.json({ error: "Start this branch preview before capturing it." }, { status: 409 });
  try {
    const sandbox = await Sandbox.get({ name: preview.sandbox_name });
    const resumed = await sandbox.runCommand({ cmd: "true", args: [], timeoutMs: 5_000 });
    if (resumed.exitCode !== 0) return NextResponse.json({ error: "Could not resume branch Sandbox." }, { status: 502 });
    await extendSandboxTimeout(sandbox);
    await sandbox.update({ networkPolicy: screenshotNetworkPolicy });
    const install = await sandbox.runCommand({ cmd: "npx", args: ["--yes", "playwright", "install", "chromium"], timeoutMs: 28_000 });
    if (install.exitCode !== 0) return NextResponse.json({ error: "Could not prepare Chromium in the Sandbox." }, { status: 502 });
    const capture = await sandbox.runCommand({
      cmd: "npx",
      args: ["--yes", "playwright", "screenshot", "--browser=chromium", "--viewport-size=1440,900", "--wait-for-timeout=1200", `http://127.0.0.1:${preview.preview_port}`, SCREENSHOT_PATH],
      timeoutMs: 25_000,
    });
    if (capture.exitCode !== 0) return NextResponse.json({ error: (await capture.stderr()).slice(-1_500) || "Screenshot failed." }, { status: 502 });
    const image = await sandbox.readFileToBuffer({ path: SCREENSHOT_PATH });
    if (!image || image.byteLength === 0 || image.byteLength > 4 * 1024 * 1024) return NextResponse.json({ error: "Screenshot exceeds the 4 MB limit." }, { status: 502 });
    const { error: storageError } = await access.supabase.storage.from(SCREENSHOT_BUCKET).upload(`${id}/branches/${previewId}/latest.png`, image, { contentType: "image/png", cacheControl: "0", upsert: true });
    if (storageError) return NextResponse.json({ error: "Could not persist branch screenshot. Verify the project screenshot storage migration." }, { status: 503 });
    await access.supabase.from("project_previews").update({ expires_at: new Date(Date.now() + PREVIEW_IDLE_TIMEOUT_MS).toISOString() }).eq("id", previewId);
    return NextResponse.json({ captured: true, bytes: image.byteLength });
  } catch {
    return NextResponse.json({ error: "Could not capture this branch preview." }, { status: 502 });
  } finally {
    // Re-hydrate the sandbox reference in the catch/finally path only when needed.
    try {
      const sandbox = await Sandbox.get({ name: preview.sandbox_name });
      // The preview keeps running after a capture, so it must keep outbound access.
      await sandbox.update({ networkPolicy: previewNetworkPolicy() });
    } catch { /* Sandbox may have expired during capture. */ }
  }
}
