import { beforeEach, describe, expect, it } from "vitest";
import {
  decryptEnvironmentValue,
  encryptEnvironmentValue,
  validateEnvironmentVariables,
} from "./env-secrets";

describe("environment secret encryption", () => {
  beforeEach(() => {
    process.env.ENV_ENCRYPTION_KEY = Buffer.alloc(32, 23).toString("base64");
  });

  it("round-trips values with AES-256-GCM", () => {
    const value = "a sensitive value with unicode ✓";
    expect(decryptEnvironmentValue(encryptEnvironmentValue(value))).toBe(value);
  });

  it("uses a new nonce for each encryption", () => {
    const first = encryptEnvironmentValue("same");
    const second = encryptEnvironmentValue("same");
    expect(first).not.toBe(second);
    expect(decryptEnvironmentValue(first)).toBe("same");
    expect(decryptEnvironmentValue(second)).toBe("same");
  });

  it("rejects tampered ciphertext", () => {
    const parts = encryptEnvironmentValue("secret").split(".");
    parts[2] = `${parts[2].slice(0, -2)}AA`;
    expect(() => decryptEnvironmentValue(parts.join("."))).toThrow();
  });

  it("requires a 32-byte encryption key", () => {
    process.env.ENV_ENCRYPTION_KEY = Buffer.alloc(16, 1).toString("base64");
    expect(() => encryptEnvironmentValue("secret")).toThrow(/32 bytes/);
  });
});

describe("environment variable validation", () => {
  it("accepts normal variables", () => {
    expect(validateEnvironmentVariables({ API_URL: "https://example.test", FEATURE_FLAG: "true" })).toEqual({
      API_URL: "https://example.test",
      FEATURE_FLAG: "true",
    });
  });

  it("rejects reserved and platform variables", () => {
    expect(validateEnvironmentVariables({ PATH: "/tmp" })).toBeNull();
    expect(validateEnvironmentVariables({ NODE_OPTIONS: "--inspect" })).toBeNull();
    expect(validateEnvironmentVariables({ VERCEL_TOKEN: "token" })).toBeNull();
  });

  it("rejects invalid names, oversized values and oversized maps", () => {
    expect(validateEnvironmentVariables({ "not-valid": "x" })).toBeNull();
    expect(validateEnvironmentVariables({ GOOD: "x".repeat(16_385) })).toBeNull();
    expect(validateEnvironmentVariables(Object.fromEntries(Array.from({ length: 65 }, (_, i) => [`KEY_${i}`, "x"])))).toBeNull();
  });

  it("fails closed for invalid shapes", () => {
    expect(validateEnvironmentVariables(null)).toBeNull();
    expect(validateEnvironmentVariables([])).toBeNull();
    expect(validateEnvironmentVariables({ A: 1 })).toBeNull();
  });
});
