import { expect, test } from "@playwright/test";

test("online navigation bypasses a stale cached page and the recovery URL keeps saved projects", async ({ page, context }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.locator("#new3D").click();
  await page.locator("#addObject").click();
  await page.locator("#projectName").fill("Before update");
  await page.locator("#save").click();
  await expect(page.locator("#recents")).toBeHidden();
  await page.waitForFunction(() => document.getElementById("saveState").textContent === "Saved on device");
  await page.evaluate(async () => {
    const name = (await caches.keys()).find(key => key.startsWith("eventar:"));
    const cache = await caches.open(name);
    await cache.put("index.html", new Response("<title>Old planner</title>", {
      headers: { "Content-Type": "text/html" }
    }));
  });
  await page.goto("/update.html");
  await expect(page.locator("#recents button")).toContainText("Before update");
  await context.setOffline(true);
  await page.reload();
  await page.locator("#recents button").click();
  await expect(page.locator('[data-handle="translate"]')).toBeVisible();
});
