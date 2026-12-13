import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const RESERVED = new Set(["PATH", "HOME", "HOST", "HOSTNAME", "PORT", "NODE_OPTIONS", "LD_PRELOAD"]);

function encryptionKey() {
  const raw = process.env.ENV_ENCRYPTION_KEY;
  if (!raw) throw new Error("ENV_ENCRYPTION_KEY is not configured.");
  const key = /^[a-f0-9]{64}$/i.test(raw) ? Buffer.from(raw, "hex") : Buffer.from(raw, "base64");
  if (key.byteLength !== 32) throw new Error("ENV_ENCRYPTION_KEY must encode exactly 32 bytes.");
  return key;
}

export function validateEnvironmentVariables(value: unknown): Record<string, string> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const entries = Object.entries(value);
  if (entries.length > 64) return null;

  const result: Record<string, string> = {};
  let totalBytes = 0;
  for (const [name, raw] of entries) {
    if (!/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(name) || RESERVED.has(name.toUpperCase()) || name.toUpperCase().startsWith("VERCEL_")) {
      return null;
    }
    if (typeof raw !== "string" || Buffer.byteLength(raw, "utf8") > 16_384) return null;
    totalBytes += Buffer.byteLength(name, "utf8") + Buffer.byteLength(raw, "utf8");
    if (totalBytes > 64 * 1024) return null;
    result[name] = raw;
  }
  return result;
}

export function encryptEnvironmentValue(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv.toString("base64"), cipher.getAuthTag().toString("base64"), encrypted.toString("base64")].join(".");
}

export function decryptEnvironmentValue(payload: string): string {
  const [ivPart, tagPart, dataPart] = payload.split(".");
  if (!ivPart || !tagPart || !dataPart) throw new Error("Encrypted environment value is malformed.");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivPart, "base64"));
  decipher.setAuthTag(Buffer.from(tagPart, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(dataPart, "base64")), decipher.final()]).toString("utf8");
}

export function decryptEnvironmentRows(rows: { name: string; encrypted_value: string }[]) {
  return Object.fromEntries(rows.map((row) => [row.name, decryptEnvironmentValue(row.encrypted_value)]));
}
