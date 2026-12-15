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

test("build indicator compares the loaded shell with Pages without reloading", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, serviceWorkers: "block" });
  await page.goto("/");
  const state = page.locator("#releaseState");
  await expect(state).toHaveText("Matches Pages");
  const original = await page.locator("#buildId").innerText();
  await page.route("**/version.json?*", route => route.fulfill({ json: { build: "#999 · abcdef0" } }));
  await page.locator("#checkBuild").click();
  await expect(state).toContainText("#999 · abcdef0");
  await expect(page.locator("#buildId")).toHaveText(original);
  await expect(page.locator("#reloadBuild")).toBeVisible();
  await page.locator("#lang").selectOption("ru");
  await expect(state).toContainText("На Pages");
  await page.route("**/version.json?*", route => route.abort());
  await page.locator("#checkBuild").click();
  await expect(state).toHaveText("Не удалось проверить");
  await page.close();
});

test("iPhone without immersive AR offers the public planner in HelloXR", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "userAgent", { value: "iPhone Safari" });
    Object.defineProperty(navigator, "xr", { value: undefined });
  });
  await page.goto("/");
  await page.locator("#new3D").click();
  await page.locator("#addObject").click();
  await page.locator("#fieldBtn").click();
  await expect(page.locator("#startAR")).toBeDisabled();
  const link = page.locator("#iosAR a");
  await expect(link).toBeVisible();
  const url = new URL(await link.getAttribute("href"));
  expect(url.origin).toBe("https://helloxr.app");
  expect([...url.searchParams]).toEqual([["to", "https://denisshvornev.github.io/EventAR/"]]);
});
