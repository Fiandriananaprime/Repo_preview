import { NextResponse } from "next/server";
import { getOwnedSandbox } from "@/lib/project-sandbox";
import { PREVIEW_IDLE_TIMEOUT_MS, SANDBOX_TIMEOUT_MS, screenshotNetworkPolicy } from "@/lib/sandbox";

export const runtime = "nodejs";
export const maxDuration = 60;

const SCREENSHOT_PATH = "/tmp/repo-preview-screenshot.png";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedSandbox(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });
  try {
    await access.sandbox.extendTimeout(SANDBOX_TIMEOUT_MS);
    const image = await access.sandbox.readFileToBuffer({ path: SCREENSHOT_PATH });
    if (!image) return NextResponse.json({ error: "No screenshot has been captured yet." }, { status: 404 });
    return new Response(new Uint8Array(image), {
      headers: {
        "Content-Type": "image/png",
        "Content-Length": String(image.byteLength),
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "No screenshot is available yet." }, { status: 404 });
  }
}

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await getOwnedSandbox(id);
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });
  const port = access.session.preview_port;
  if (access.session.status !== "running" || typeof port !== "number" || port < 1024 || port > 65535) {
    return NextResponse.json({ error: "Start a preview before capturing a screenshot." }, { status: 409 });
  }

  try {
    await access.sandbox.extendTimeout(SANDBOX_TIMEOUT_MS);
    await access.sandbox.update({ networkPolicy: screenshotNetworkPolicy });
    const install = await access.sandbox.runCommand({
      cmd: "npx",
      args: ["--yes", "playwright", "install", "chromium"],
      timeoutMs: 28_000,
    });
    if (install.exitCode !== 0) {
      return NextResponse.json({ error: "Could not prepare Chromium in this sandbox. Check the sandbox network policy and try again." }, { status: 502 });
    }

    const capture = await access.sandbox.runCommand({
      cmd: "npx",
      args: [
        "--yes", "playwright", "screenshot",
        "--browser=chromium",
        "--viewport-size=1440,900",
        "--wait-for-timeout=1200",
        `http://127.0.0.1:${port}`,
        SCREENSHOT_PATH,
      ],
      timeoutMs: 25_000,
    });
    if (capture.exitCode !== 0) {
      return NextResponse.json({ error: (await capture.stderr()).slice(-1_500) || "The preview could not be captured." }, { status: 502 });
    }
    const image = await access.sandbox.readFileToBuffer({ path: SCREENSHOT_PATH });
    if (!image || image.byteLength > 4 * 1024 * 1024) {
      return NextResponse.json({ error: "Screenshot is empty or exceeds the 4 MB limit." }, { status: 502 });
    }
    const expiresAt = new Date(Date.now() + PREVIEW_IDLE_TIMEOUT_MS).toISOString();
    await access.supabase.from("sandbox_sessions").update({ expires_at: expiresAt }).eq("id", access.session.id);
    const { error: thumbnailError } = await access.supabase
      .from("projects")
      .update({ thumbnail_url: `/api/projects/${id}/screenshot` })
      .eq("id", id);
    if (thumbnailError) console.error("Could not update project screenshot thumbnail", thumbnailError);
    return NextResponse.json({ captured: true, bytes: image.byteLength, capturedAt: new Date().toISOString(), expiresAt });
  } catch {
    return NextResponse.json({ error: "Screenshot capture failed. Verify that the preview is reachable and Chromium can start." }, { status: 502 });
  } finally {
    await access.sandbox.update({ networkPolicy: "deny-all" }).catch(() => undefined);
  }
}
