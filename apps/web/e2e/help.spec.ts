import { expect, test } from "@playwright/test";

test.describe("public help center", () => {
  test("renders product status and support links", async ({ page }) => {
    await page.goto("/help");

    await expect(page).toHaveTitle(/Help & support/);
    await expect(page.getByRole("heading", { name: "How can we help?" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Current status" })).toBeVisible();
    await expect(page.getByText("Interactive PTY terminal and logs")).toBeVisible();
    await expect(page.getByText("Branch and pull request previews")).toBeVisible();
    await expect(page.getByRole("link", { name: /GitHub issues/ })).toHaveAttribute(
      "href",
      "https://github.com/Fiandriananaprime/Repo_preview/issues",
    );
  });

  test("keeps the support center usable on a mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/help");

    await expect(page.getByRole("heading", { name: "How can we help?" })).toBeVisible();
    const horizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(horizontalOverflow).toBe(false);
  });
});
