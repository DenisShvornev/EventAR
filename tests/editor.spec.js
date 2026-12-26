import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
const fixture = (name) => "examples/" + name;
async function dragHandle(page, kind, dx, dy) {
  const handle = page.locator('[data-handle="' + kind + '"]');
  await handle.scrollIntoViewIfNeeded();
  const box = await handle.boundingBox();
  const x = box.x + box.width/2, y = box.y + box.height/2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x+dx, y+dy, {steps:6});
  await page.mouse.up();
}
async function home(page, lang = "en") {
  await page.goto("/");
  await page.locator("#lang").selectOption(lang);
  await expect(page.locator("#newProject")).toBeVisible();
}
async function fromPlan(page, file) {
  await page.locator("#newProject").click();
  await page.locator("#planPanel summary").click();
  await page.locator("#changePlan").click();
  const chooser = page.waitForEvent("filechooser");
  await page.locator("#choosePlan").click();
  await (await chooser).setFiles(file);
  await expect(page.locator("#map image")).toHaveCount(1);
}
async function setFile(page, button, file) {
  const chooser = page.waitForEvent("filechooser");
  await page.locator("#" + button).click();
  await (await chooser).setFiles(file);
}
async function exported(page) {
  const download = page.waitForEvent("download");
  await page.locator("#export").click();
  return JSON.parse(await readFile(await (await download).path(), "utf8"));
}
test("image, calibration, independent instances, orientation and portable project", async ({
  page,
  browser,
}, info) => {
  await home(page, "ru");
  await fromPlan(page, fixture("park.png"));
  await expect(page.locator("#planInfo")).toContainText("Масштаб не проверен");
  await page.locator("#addObject").click();
  await page.locator("#asset").selectOption("marquee");
  await page.locator("#addObject").click();
  await page.locator("#addObject").click();
  await dragHandle(page, "rotate", 40, 40);
  await dragHandle(page, "resize", 10, 0);
  await page.locator("#scale").click();
  await page.locator("#map").click({ position: { x: 120, y: 120 } });
  await page.locator("#map").click({ position: { x: 320, y: 120 } });
  await page.locator("#meters").fill("40");
  await page.locator("#scaleForm .primary").click();
  await expect(page.locator("#planInfo")).toContainText("Масштаб уточнён");
  await page.locator("#threeView").click();
  await expect(page.locator("#scene canvas")).toBeVisible();
  await page
    .locator("#scene canvas")
    .dragTo(page.locator("#scene canvas"), {
      sourcePosition: { x: 100, y: 100 },
      targetPosition: { x: 180, y: 115 },
    });
  await page.locator("#topView").click();
  await expect(page.locator("#map [data-object]")).toHaveCount(3);
  await page.locator("#projectName").fill("Парк / Park");
  await expect(page.locator("#saveState")).toHaveText(
    "Сохранено на устройстве",
  );
  const p = await exported(page);
  expect(p.objects[2].rotation).toBeCloseTo(90, 0);
  expect(p.objects[2].w).toBeCloseTo(7.5, 1);
  expect(p.objects[1].rotation).toBe(0);
  expect(p.geo).toBeNull();
  expect(p.plan.calibrated).toBeTruthy();
  await page.reload();
  await page.locator("#recents button").click();
  expect(await exported(page)).toEqual(p);
  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    const mobile = await phone.newPage();
    await mobile.goto(info.project.use.baseURL);
    await mobile.locator("#lang").selectOption("en");
    await setFile(mobile, "openFile", {
      name: "park.eventar.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(p)),
    });
    await expect(mobile.locator("#object option")).toHaveCount(3);
    const copy = await exported(mobile);
    expect(copy).toEqual({ ...p, id: copy.id });
    expect(copy.id).not.toBe(p.id);
    expect(
      await mobile.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await mobile.locator("#fieldBtn").click();
    await expect(mobile.locator("#xrState")).toContainText("unavailable");
    await mobile.locator("#field2D").click();
    await expect(mobile.locator("#map")).toBeVisible();
  } finally {
    await phone.close();
  }
});
test("3D-first textured GLB, floor placement, save, offline reopen and transfer", async ({
  page,
  context,
  browser,
}, info) => {
  await home(page);
  await page.locator("#newProject").click();
  await page.locator("#threeView").click();
  await expect(page.locator("#scene canvas")).toBeVisible();
  await setFile(page, "modelFile", fixture("canopy.glb"));
  await expect(page.locator("#object option")).toHaveCount(1);
  expect((await exported(page)).objects[0]).toMatchObject({ w: 4, h: 3 });
  await page.locator("#addObject").click();
  await dragHandle(page, "translate", -65, 30);
  await page.locator("#focus").click();
  await page.locator("#fit").click();
  await page.locator("#projectName").fill("Canopy draft");
  await expect(page.locator("#saveState")).toHaveText("Saved on device");
  const p = await exported(page);
  expect(p.plan).toBeNull();
  expect(p.geo).toBeNull();
  expect(p.assets).toHaveLength(1);
  expect(Buffer.from(p.assets[0].glb.split(",")[1], "base64")).toEqual(
    await readFile(fixture("canopy.glb")),
  );
  expect(Math.hypot(p.objects[1].x, p.objects[1].z)).toBeGreaterThan(0.1);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await page.locator("#recents button").click();
  await expect(page.locator("#scene canvas")).toBeVisible();
  expect(await exported(page)).toEqual(p);
  const other = await browser.newContext();
  try {
    const another = await other.newPage();
    await another.goto(info.project.use.baseURL);
    await setFile(another, "openFile", {
      name: "canopy.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(p)),
    });
    await expect(another.locator("#scene canvas")).toBeVisible();
    const copy = await exported(another);
    expect(copy).toEqual({ ...p, id: copy.id });
  } finally {
    await other.close();
  }
});
test("PDF uses its first page and invalid imports preserve the current project in both languages", async ({
  page,
}) => {
  await home(page);
  await fromPlan(page, fixture("park.pdf"));
  await expect(page.locator("#planInfo")).toContainText("page 1");
  await page.locator("#addObject").click();
  await expect(page.locator("#saveState")).toHaveText("Saved on device");
  const original = await exported(page);
  for (const [lang, error] of [
    ["en", "Damaged"],
    ["ru", "Повреждённый"],
  ]) {
    await page.locator("#lang").selectOption(lang);
    await setFile(page, "editorImport", {
      name: "broken.json",
      mimeType: "application/json",
      buffer: Buffer.from("{"),
    });
    await expect(page.locator("#notice")).toContainText(error);
    await setFile(page, "modelFile", {
      name: "wrong.obj",
      mimeType: "text/plain",
      buffer: Buffer.from("unsupported"),
    });
    await expect(page.locator("#notice")).toContainText("glTF");
    expect(await exported(page)).toEqual(original);
  }
  const broken = structuredClone(original);
  broken.plan.image = "data:image/png;base64,QQ==";
  await setFile(page, "editorImport", {
    name: "broken.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(broken)),
  });
  await expect(page.locator("#notice")).toContainText("Повреждённый");
  expect(await exported(page)).toEqual(original);
});
test("current and legacy projects can request AR from the origin with location blocked", async ({ page }) => {
  await page.addInitScript(() => {
    window.locationReads = 0;
    Object.defineProperty(navigator, "geolocation", {
      get() {
        window.locationReads++;
        throw new Error("Location blocked");
      },
    });
    Object.defineProperty(navigator, "xr", { value: {
      isSessionSupported: async () => true,
      requestSession: async () => { throw new DOMException("Denied", "NotAllowedError"); },
    }});
  });
  await home(page);
  await page.locator("#newProject").click();
  await page.locator("#threeView").click();
  await page.locator("#addObject").click();
  const project = await exported(page);
  const legacy = { ...project, geo: { lat: -28, lon: 150, bearing: 90 } };
  for (const p of [project, legacy]) {
    if (p === legacy) {
      page.once("dialog", dialog => dialog.accept());
      await setFile(page, "editorImport", {name: "legacy.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(p))});
      await expect(page.locator("#notice")).toContainText("separate copy");
    }
    await page.locator("#fieldBtn").click();
    await expect(page.locator("#startAR")).toBeEnabled();
    await page.locator("#startAR").click();
    await expect(page.locator("#xrState")).toContainText("permission denied");
    await page.locator("#field3D").click();
    const after = await exported(page);
    expect(after.objects).toEqual(p.objects);
    expect(after.geo).toEqual(p.geo);
  }
  expect(await page.evaluate(() => window.locationReads)).toBe(0);
});
test("JPEG and WebP files open offline, and PDF page one imports offline", async ({
  page,
  context,
}) => {
  await home(page);
  await expect(page.locator("#offline")).toHaveText("Ready to open offline");
  await context.setOffline(true);
  for (const [ext, mime] of [
    ["jpg", "image/jpeg"],
    ["webp", "image/webp"],
  ]) {
    const encoded = await page.evaluate((type) => {
      const c = document.createElement("canvas");
      c.width = 80;
      c.height = 50;
      c.getContext("2d").fillRect(5, 5, 50, 30);
      return c.toDataURL(type).split(",")[1];
    }, mime);
    await fromPlan(page, {
      name: "photo." + ext,
      mimeType: mime,
      buffer: Buffer.from(encoded, "base64"),
    });
    const p = await exported(page);
    expect(p.plan.width).toBe(80);
    expect(p.plan.height).toBe(50);
    page.once("dialog", (d) => d.accept());
    await page.locator("#homeBtn").click();
  }
  await fromPlan(page, fixture("park.pdf"));
  expect((await exported(page)).plan.page).toBe(1);
});
test("a later local edit survives a stale tab, reimport and oversized model", async ({
  page,
  context,
}, info) => {
  await home(page);
  await page.locator("#newProject").click();
  await page.locator("#threeView").click();
  await page.locator("#addObject").click();
  await expect(page.locator("#saveState")).toHaveText("Saved on device");
  const snapshot = await exported(page);
  const stale = await context.newPage();
  await stale.goto(info.project.use.baseURL);
  await stale.locator("#recents button").click();
  await page.locator("#projectName").fill("Current venue");
  await expect(page.locator("#saveState")).toHaveText("Saved on device");
  await stale.locator("#projectName").fill("Other edits");
  await expect(stale.locator("#notice")).toContainText("Another tab");
  await setFile(page, "modelFile", {
    name: "big.glb",
    mimeType: "model/gltf-binary",
    buffer: Buffer.alloc(16 * 1024 * 1024 + 1),
  });
  await expect(page.locator("#notice")).toContainText("too large");
  expect((await exported(page)).objects).toEqual(snapshot.objects);
  await setFile(page, "editorImport", {
    name: "old.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(snapshot)),
  });
  await expect(page.locator("#notice")).toContainText("separate copy");
  await expect(page.locator("#saveState")).toHaveText("Saved on device");
  await page.locator("#homeBtn").click();
  await expect(page.locator("#recents button")).toHaveCount(2);
  await page
    .locator("#recents button")
    .filter({ hasText: "Current venue" })
    .click();
  await expect(page.locator("#projectName")).toHaveValue("Current venue");
});
test("missing WebGL falls back to an editable top view on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.includes("webgl") ? null : get.call(this, type, ...args);
    };
  });
  await home(page, "ru");
  await page.locator("#newProject").click();
  await page.locator("#threeView").click();
  await expect(page.locator("#map")).toBeVisible();
  await expect(page.locator("#notice")).toContainText("3D недоступен");
  await page.locator("#addObject").click();
  await dragHandle(page, "translate", -45, 28);
  const p = await exported(page);
  expect(p.objects[0].x).not.toBe(0);
  await page.locator("#remove").click();
  await expect(page.locator("#map [data-object]")).toHaveCount(0);
});

test("fit and selection cover sites spanning 100, 500 and 1250 metres", async ({page}) => {
  await home(page);
  await page.locator("#newProject").click();
  await page.locator("#threeView").click();
  await page.locator("#addObject").click();
  await page.locator("#asset").selectOption("marquee");
  await page.locator("#addObject").click();
  await page.locator("#topView").click();
  for (const extent of [100, 500, 1250]) {
    await expect(page.locator("#saveState")).toHaveText("Saved on device");
    const site = await exported(page);
    site.objects[1].x = site.objects[1].z = extent;
    await setFile(page, "editorImport", {
      name: "site.json", mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(site)),
    });
    await expect(page.locator("#scene canvas")).toBeVisible();
    await page.locator("#topView").click();
    await page.locator("#object").selectOption({index: 1});
    await page.locator("#fit").click();
    const footprint = page.locator("#map [data-object]").last();
    await expect(footprint).toBeInViewport();
    await page.locator("#focus").click();
    await expect(footprint).toBeInViewport();
    const p = await exported(page);
    expect([p.objects[1].x, p.objects[1].z]).toEqual([extent,extent]);
  }
  await page.locator("#threeView").click();
  await page.locator("#focus").click();
  await expect(page.locator("#scene canvas")).toBeVisible();
});
test("north can be marked or typed and survives save and transfer", async ({page}) => {
  await home(page);
  await page.locator("#newProject").click();
  await page.locator("#threeView").click();
  await page.locator("#addObject").click();
  const original = await exported(page);
  await page.locator("#topView").click();
  await page.locator("#northBadge").click();
  const box = await page.locator("#northDial").boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y - 40);
  await page.mouse.down();
  await page.mouse.move(x + 40, y);
  await page.mouse.up();
  await expect(page.locator("#northAngle")).toHaveValue("90");
  await page.locator("#northForm button").click();
  await expect(page.locator("#northArrow")).toHaveCSS("transform", "matrix(0, 1, -1, 0, 0, 0)");
  await page.locator("#threeView").click();
  await page.locator("#northBadge").click();
  await expect(page.locator("#northAngle")).toHaveValue("90");
  await page.locator("#northAngle").fill("32.5");
  await page.locator("#northForm button").first().click();
  await expect(page.locator("#saveState")).toHaveText("Saved on device");
  await page.reload();
  await page.locator("#recents button").click();
  const stored = await exported(page);
  expect(stored.northAngle).toBe(32.5);
  expect(stored.objects).toEqual(original.objects);
  await setFile(page,"editorImport",{name:"north.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(stored))});
  await expect(page.locator("#notice")).toContainText("separate copy");
  expect((await exported(page)).northAngle).toBe(32.5);
  const bad = {...stored, northAngle:360};
  await setFile(page,"editorImport",{name:"bad.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(bad))});
  await expect(page.locator("#notice")).toContainText("Damaged");
  expect((await exported(page)).northAngle).toBe(32.5);
});
test("compass permission denial leaves manual north alignment and AR available", async ({page}) => {
  await page.addInitScript(() => {
    window.compassRequests = [];
    Object.defineProperty(window, "DeviceOrientationEvent", {value: {
      requestPermission: async absolute => {
        window.compassRequests.push(absolute);
        return "denied";
      }
    }});
    Object.defineProperty(navigator, "xr", {value: {isSessionSupported: async () => true}});
  });
  await home(page, "ru");
  await page.locator("#newProject").click();
  await page.locator("#threeView").click();
  await page.locator("#fieldBtn").click();
  await page.locator("#compassSettings summary").click();
  await page.locator("#compassForm button").click();
  expect(await page.evaluate(() => window.compassRequests)).toEqual([]);
  await page.locator("#headingCorrection").fill("-7");
  await page.locator("#compassForm button").click();
  await expect(page.locator("#compassState")).toContainText("Компас недоступен");
  expect(await page.evaluate(() => window.compassRequests)).toEqual([true]);
  await expect(page.locator("#startAR")).toBeEnabled();
  await expect(page.locator('[data-t="fieldHelp"]')).toContainText("истинному северу");
  await page.locator("#field2D").click();
  await expect(page.locator("#map")).toBeVisible();
});
test("viewport rotation and resizing affect only the selection and survive export", async ({page}) => {
  await home(page);
  await page.locator("#newProject").click();
  await page.locator("#threeView").click();
  await page.locator("#addObject").click();
  await page.locator("#addObject").click();
  await page.locator("#topView").click();
  const before = await exported(page);
  await dragHandle(page, "rotate", 40, 40);
  await dragHandle(page, "resize", 40, 0);
  const two = await exported(page);
  expect(two.objects[0]).toEqual(before.objects[0]);
  expect(two.objects[1].rotation).toBeCloseTo(90, 0);
  expect(two.objects[1].w).toBeCloseTo(2*before.objects[1].w, 0);
  expect(two.objects[1].h).toBe(before.objects[1].h);
  await page.locator("#threeView").click();
  await dragHandle(page, "resize", 20, 0);
  const three = await exported(page);
  expect(three.objects[1].h).toBeCloseTo(1.5*two.objects[1].h, 1);
  expect(three.objects[0]).toEqual(before.objects[0]);
});
test("panning and cancelling a gizmo gesture leave the saved transform intact", async ({page}) => {
  await home(page);
  await page.locator("#newProject").click();
  await page.locator("#threeView").click();
  await page.locator("#addObject").click();
  await page.locator("#topView").click();
  const original = await exported(page);
  const map = page.locator("#map");
  const box = await map.boundingBox();
  const before = await map.getAttribute("viewBox");
  await page.mouse.move(box.x+22, box.y+22);
  await page.mouse.down();
  await page.mouse.move(box.x+65, box.y+55);
  await page.mouse.up();
  expect(await map.getAttribute("viewBox")).not.toBe(before);
  const handle = page.locator('[data-handle="translate"]');
  await handle.evaluate(el => el.addEventListener("pointerdown", e => el.dataset.pointer = e.pointerId, {once:true}));
  const h = await handle.boundingBox();
  await page.mouse.move(h.x+h.width/2,h.y+h.height/2);
  await page.mouse.down();
  await page.mouse.move(h.x+65,h.y+35);
  await handle.evaluate(el => el.releasePointerCapture(Number(el.dataset.pointer)));
  await page.mouse.move(h.x+70,h.y+40);
  await page.mouse.up();
  expect((await exported(page)).objects).toEqual(original.objects);
});

test("mobile pinch zoom keeps the midpoint fixed and releases without a jump", async ({browser, browserName}, info) => {
  test.skip(browserName !== "chromium", "CDP touch input");
  const ctx = await browser.newContext({ viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true });
  try {
    const page = await ctx.newPage();
    await page.goto(info.project.use.baseURL);
    await page.locator("#newProject").tap();
    const map = page.locator("#map");
    const box = await map.boundingBox();
    const view = () => map.evaluate(el => el.getAttribute("viewBox").split(" ").map(Number));
    const session = await ctx.newCDPSession(page);
    const touch = (type, offsets) => session.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: offsets.map((dx, id) => ({
        id, x: box.x + box.width / 3 + dx, y: box.y + box.height / 2,
      })),
    });
    const before = await view();
    await touch("touchStart", [-35, 35]);
    await touch("touchMove", [-70, 70]);
    await touch("touchEnd", []);
    const zoomed = await view();
    expect(zoomed[2]).toBeCloseTo(before[2] / 2, 2);
    expect(zoomed[0] + zoomed[2] / 3).toBeCloseTo(before[0] + before[2] / 3, 2);
    await touch("touchStart", [-70, 70]);
    await touch("touchMove", [-35, 35]);
    await touch("touchEnd", []);
    const restored = await view();
    restored.forEach((value, i) => expect(value).toBeCloseTo(before[i], 2));
    await map.tap({position:{x:50, y:80}});
    expect(await view()).toEqual(restored);
  } finally {
    await ctx.close();
  }
});
