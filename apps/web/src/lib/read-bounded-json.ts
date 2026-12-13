export type BoundedBodyResult =
  | { ok: true; text: string }
  | { ok: false; reason: "too_large" | "invalid" };

export async function readBoundedText(request: Request, maxBytes: number): Promise<BoundedBodyResult> {
  const contentLength = request.headers.get("content-length");
  if (contentLength && (!/^\\d+$/.test(contentLength) || Number(contentLength) > maxBytes)) {
    return { ok: false, reason: "too_large" };
  }
  if (!request.body) return { ok: false, reason: "invalid" };

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return { ok: false, reason: "too_large" };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, reason: "invalid" };
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return { ok: true, text: new TextDecoder("utf-8", { fatal: true }).decode(bytes) };
  } catch {
    return { ok: false, reason: "invalid" };
  }
}

export type BoundedJsonResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: "too_large" | "invalid" };

export async function readBoundedJson<T>(request: Request, maxBytes: number): Promise<BoundedJsonResult<T>> {
  const bounded = await readBoundedText(request, maxBytes);
  if (!bounded.ok) return bounded;
  try {
    return { ok: true, data: JSON.parse(bounded.text) as T };
  } catch {
    return { ok: false, reason: "invalid" };
  }
}
