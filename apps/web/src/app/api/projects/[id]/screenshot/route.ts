import { NextResponse } from "next/server";
import { getOwnedProject, getOwnedSandbox } from "@/lib/project-sandbox";
import { extendSandboxTimeout, PREVIEW_IDLE_TIMEOUT_MS, previewNetworkPolicy, screenshotNetworkPolicy } from "@/lib/sandbox";

export const runtime = "nodejs";
export const maxDuration = 60;

const SCREENSHOT_BUCKET = "project-screenshots";
const SCREENSHOT_PATH = "latest.png";
const SCREENSHOT_MAX_BYTES = 4 * 1024 * 1024;

function imageResponse(bytes: ArrayBuffer | Buffer) {
  const body = bytes instanceof Buffer ? new Uint8Array(bytes) : new Uint8Array(bytes);
  return new Response(body, {
    headers: {
      "Content-Type": "image/png",
      "Content-Length": String(body.byteLength),
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const owned = await getOwnedProject(id);
  if ("error" in owned) return NextResponse.json({ error: owned.error }, { status: owned.status });

  // Screenshots live in a private Storage bucket, so they survive Sandbox expiry.
  const { data: storedImage } = await owned.supabase.storage
    .from(SCREENSHOT_BUCKET)
    .download(`${id}/${SCREENSHOT_PATH}`);
  if (storedImage) return imageResponse(await storedImage.arrayBuffer());

  // Backward compatibility for screenshots captured before persistent storage was enabled.
  const access = await getOwnedSandbox(id);
  if ("error" in access) return NextResponse.json({ error: "No screenshot has been captured yet." }, { status: 404 });
  try {
    await extendSandboxTimeout(access.sandbox);
    const image = await access.sandbox.readFileToBuffer({ path: "/tmp/repo-preview-screenshot.png" });
    if (!image) return NextResponse.json({ error: "No screenshot has been captured yet." }, { status: 404 });
    return imageResponse(image);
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
    await extendSandboxTimeout(access.sandbox);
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
        "/tmp/repo-preview-screenshot.png",
      ],
      timeoutMs: 25_000,
    });
    if (capture.exitCode !== 0) {
      return NextResponse.json({ error: (await capture.stderr()).slice(-1_500) || "The preview could not be captured." }, { status: 502 });
    }
    const image = await access.sandbox.readFileToBuffer({ path: "/tmp/repo-preview-screenshot.png" });
    if (!image || image.byteLength === 0 || image.byteLength > SCREENSHOT_MAX_BYTES) {
      return NextResponse.json({ error: "Screenshot is empty or exceeds the 4 MB limit." }, { status: 502 });
    }

    const { error: storageError } = await access.supabase.storage
      .from(SCREENSHOT_BUCKET)
      .upload(`${id}/${SCREENSHOT_PATH}`, image, {
        contentType: "image/png",
        cacheControl: "0",
        upsert: true,
      });
    if (storageError) {
      console.error("Could not persist project screenshot", storageError);
      return NextResponse.json({ error: "Could not save the screenshot. Apply the project screenshot storage migration and retry." }, { status: 503 });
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
    // The preview keeps running after a capture, so it must keep outbound access.
    await access.sandbox.update({ networkPolicy: previewNetworkPolicy() }).catch(() => undefined);
  }
}
