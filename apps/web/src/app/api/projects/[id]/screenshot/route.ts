import { NextResponse } from "next/server";
import { getOwnedProject, getOwnedSandbox } from "@/lib/project-sandbox";
import { extendSandboxTimeout, PREVIEW_IDLE_TIMEOUT_MS, screenshotNetworkPolicy } from "@/lib/sandbox";

export const runtime = "nodejs";
export const maxDuration = 60;
