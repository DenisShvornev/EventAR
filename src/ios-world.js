import * as THREE from "three";
import { layoutObjects, light } from "./scene.js";
import { createSessionOrigin, planNorth } from "./alignment.js";

let loading;
export function prepareWorld() {
  if (loading) return loading;
  window.THREE = THREE;
  loading = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      clearTimeout(timer);
      window.removeEventListener("xrloaded", ready);
      script.remove();
      reject(new Error("World tracking unavailable"));
    };
    const ready = async () => {
      try {
        await window.XR8.initialize();
        clearTimeout(timer);
        resolve();
      } catch { fail(); }
    };
    const timer = setTimeout(fail, 45000);
    if (window.XR8) return void ready();
    window.addEventListener("xrloaded", ready, { once: true });
    script.onerror = fail;
    script.dataset.preloadChunks = "slam";
    script.src = import.meta.env.PROD ? "./world-v1/xr.js" : "/node_modules/@8thwall/engine-binary/dist/xr.js";
    document.head.append(script);
  }).catch(error => {
    loading = null;
    throw error;
  });
  return loading;
}

export function startWorld({ project, models, getHeading, showNorth, onPose, onEnd }) {
  const xr = window.XR8;
  const canvas = document.createElement("canvas");
  canvas.id = "worldView";
  document.body.append(canvas);
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
  };
  resize();
  const site = new THREE.Group();
  const north = planNorth(project);
  const register = createSessionOrigin(north);
  const forward = new THREE.Vector3();
  const events = new AbortController();
  window.addEventListener("resize", resize, { signal: events.signal });
  let stopped = false, aligned = false, acquired = false;
  let renderer, stream, timer, status;
  function end(reason = "xrEnded") {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    events.abort();
    try { xr.stop(); } catch { /* Camera may not have opened. */ }
    stream?.getTracks().forEach(track => track.stop());
    try {
      xr.clearCameraPipelineModules();
      renderer?.dispose();
    } finally {
      canvas.remove();
      onEnd(reason);
    }
  }
  function update({ processCpuResult }) {
    if (stopped) return;
    const pose = processCpuResult?.reality;
    const tracked = pose?.trackingStatus === "NORMAL" &&
      [pose.position?.x, pose.position?.y, pose.position?.z, pose.rotation?.x,
        pose.rotation?.y, pose.rotation?.z, pose.rotation?.w].every(Number.isFinite);
    if (!tracked) {
      site.visible = false;
      showNorth(null);
      onPose(acquired ? "lostPose" : "worldScan");
      return;
    }
    acquired = true;
    forward.set(0, 0, -1).applyQuaternion(pose.rotation);
    const horizontal = Math.hypot(forward.x, forward.z) > 0.25;
    const reading = getHeading(performance.now(), aligned);
    const anchor = register(pose.position, forward, reading?.heading, reading?.manual);
    if (anchor) {
      site.position.set(anchor.x, 0, anchor.z);
      site.rotation.y = anchor.yaw;
      aligned = true;
      if (reading && horizontal) status = reading.manual ? "northSighted" : "northCompass";
    }
    site.visible = aligned;
    showNorth(aligned && horizontal
      ? north - (site.rotation.y + Math.atan2(forward.x, -forward.z)) * 180 / Math.PI
      : null);
    onPose(aligned ? status : horizontal ? "aimNorth" : "lookForward");
  }
  const module = {
    name: "eventar-world",
    onCameraStatusChange({ status, stream: feed }) {
      if (stopped) return feed?.getTracks().forEach(track => track.stop());
      if (feed) stream = feed;
      if (status === "failed") queueMicrotask(() => end("worldDenied"));
    },
    onStart() {
      if (stopped) return;
      clearTimeout(timer);
      const view = xr.Threejs.xrScene();
      renderer = view.renderer;
      light(view.scene);
      view.scene.add(site);
      // Absolute mode estimates camera height above y=0 after initialization.
      xr.XrController.updateCameraProjectionMatrix({
        origin: { x: 0, y: 1.5, z: 0 }, facing: { x: 0, y: 0, z: 0, w: 1 },
      });
      onPose("worldScan");
    },
    onUpdate: update,
    onException() { queueMicrotask(() => end("worldFailed")); },
  };
  window.addEventListener("pagehide", () => end(), { signal: events.signal });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) end();
  }, { signal: events.signal });
  async function run() {
    onPose("worldPermission");
    const motion = window.DeviceMotionEvent;
    if (motion?.requestPermission && await motion.requestPermission() !== "granted")
      return end("worldDenied");
    if (stopped) return;
    layoutObjects(site, project, models);
    site.visible = false;
    xr.XrController.configure({ disableWorldTracking: false, scale: "absolute" });
    xr.Threejs.configure({ renderCameraTexture: false });
    xr.addCameraPipelineModules([
      xr.GlTextureRenderer.pipelineModule(), xr.Threejs.pipelineModule(),
      xr.XrController.pipelineModule(), module,
    ]);
    timer = setTimeout(() => end("worldFailed"), 45000);
    await xr.run({ canvas, webgl2: true });
  }
  run().catch(error => end(error.name === "NotAllowedError" ? "worldDenied" : "worldFailed"));
  return { end: async () => end() };
}
