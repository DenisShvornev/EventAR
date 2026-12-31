import { expect, test } from "@playwright/test";

async function openField(page) {
  await page.goto("/");
  for (const id of ["newProject", "addObject", "fieldBtn"]) await page.locator("#" + id).click();
}

test("Android without WebXR never loads iOS tracking", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "userAgent", {value:"Android"});
    Object.defineProperty(navigator, "xr", {value:undefined});
  });
  const requests = [];
  page.on("request", r => requests.push(r.url()));
  await openField(page);
  await expect(page.locator("#xrState")).toContainText("unavailable");
  expect(requests.some(url => url.includes("world-v1"))).toBe(false);
});

test("iOS asks for motion, anchors at first tracked pose and hides lost poses", async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "userAgent", {value:"iPhone"});
    Object.defineProperty(navigator, "xr", {value:undefined});
    window.DeviceMotionEvent = {requestPermission: async () => window.permission};
    window.permission = "denied";
    const pipelineModule = () => ({});
    window.XR8 = {
      initialize: async () => {},
      GlTextureRenderer: {pipelineModule},
      Threejs: {pipelineModule, configure(){}, xrScene: () => ({scene:window.scene})},
      XrController: {pipelineModule, configure(o){window.options=o}, updateCameraProjectionMatrix(){}},
      addCameraPipelineModules(modules){window.world=modules.at(-1)},
      run(){
        window.scene = new window.THREE.Scene();
        window.world.onStart();
      },
      stop(){}, clearCameraPipelineModules(){},
    };
    window.frame = (trackingStatus, x) => {
      window.world.onUpdate({processCpuResult:{reality:{
        trackingStatus, position:{x,y:1.55,z:2}, rotation:{x:0,y:0,z:0,w:1},
      }}});
      const site = window.scene.children.find(c=>c.isGroup);
      return [site.visible, ...site.position.toArray()];
    };
  });
  await openField(page);
  await page.locator("#startAR").click();
  await expect(page.locator("#xrState")).toContainText("Camera or motion unavailable");
  await expect(page.locator("#worldView")).toHaveCount(0);
  await page.evaluate(()=>window.permission="granted");
  await page.locator("#startAR").click();
  await expect(page.locator("#worldExit")).toBeVisible();
  expect(await page.evaluate(()=>window.options)).toEqual({disableWorldTracking:false,scale:"absolute"});
  await page.evaluate(()=>window.frame("NORMAL",3));
  expect(await page.evaluate(()=>{
    document.querySelector("#sightNorth").click();
    return window.frame("NORMAL",4);
  })).toEqual([true,3,0,2]);
  expect(await page.evaluate(()=>window.frame("LIMITED",6))).toEqual([false,3,0,2]);
  expect(await page.evaluate(()=>window.frame("NORMAL",7))).toEqual([true,3,0,2]);
  await page.locator("#worldExit").click();
  await expect(page.locator("#worldView")).toHaveCount(0);
  await expect(page.locator("#startAR")).toBeEnabled();
});
