import { describe, expect, it } from "vitest";

import { explainPreviewError } from "./preview-errors";

describe("explainPreviewError", () => {
  it("explains a missing project directory", () => {
    const info = explainPreviewError(
      "Status code 400 is not ok: [internal] failed to start command: chdir /vercel/sandbox/WEB3-POKEDEX: no such file or directory",
    );
    expect(info.title).toBe("Project folder is missing");
    expect(info.hint).toContain("clones the repository");
  });

  it("explains an install failure", () => {
    expect(explainPreviewError("Dependency installation failed with npm: ETIMEDOUT").title)
      .toBe("Dependency installation failed");
  });

  it("keeps the raw message when no rule matches", () => {
    const info = explainPreviewError("Something unexpected happened");
    expect(info.title).toBe("Preview failed to start");
    expect(info.details).toBe("Something unexpected happened");
  });
});
