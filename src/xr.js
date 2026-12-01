import * as T from "three";
import { layoutObjects, light } from "./scene.js";
import { registerSite } from "./alignment.js";

// A new local-floor session has no geographic heading. The operator looks
// along plan-up when starting. Register once, then use XR tracking for motion.
export async function walkAR({
  overlay,
  project,
  models,
  position,
  onPose,
  onEnd,
}) {
  const session = await navigator.xr.requestSession("immersive-ar", {
    requiredFeatures: ["local-floor", "dom-overlay"],
    domOverlay: { root: overlay },
  });
  let renderer,
    ended = false;
  function cleanup() {
    if (ended) return;
    ended = true;
    renderer?.setAnimationLoop(null);
    renderer?.dispose();
    renderer?.forceContextLoss();
    onEnd();
  }
  session.addEventListener("end", cleanup, { once: true });
  try {
    renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setClearColor(0, 0);
    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType("local-floor");
    await renderer.xr.setSession(session);
    const space = renderer.xr.getReferenceSpace();
    const scene = new T.Scene();
    light(scene);
    const site = new T.Group();
    scene.add(site);
    layoutObjects(site, project, models);
    const camera = new T.PerspectiveCamera(60, 1, 0.05, 10000);
    session.updateRenderState({ depthNear: 0.05, depthFar: 10000 });
    let aligned = false;
    space.addEventListener("reset", () => {
      onPose("resetXR");
      session.end().catch(cleanup);
    });
    session.addEventListener("visibilitychange", () => {
      if (session.visibilityState !== "visible") onPose("lostPose");
    });
    renderer.setAnimationLoop((_time, frame) => {
      const pose = frame?.getViewerPose(space);
      const tracked =
        !!pose &&
        !pose.emulatedPosition &&
        session.visibilityState === "visible";
      if (tracked && !aligned) {
        const { orientation, position: viewer } = pose.transform;
        const forward = new T.Vector3(0, 0, -1).applyQuaternion(
          new T.Quaternion(
            orientation.x,
            orientation.y,
            orientation.z,
            orientation.w,
          ),
        );
        const anchor = registerSite(viewer, forward, position);
        if (anchor) {
          site.rotation.y = anchor.yaw;
          site.position.set(anchor.x, 0, anchor.z);
          aligned = true;
        }
      }
      site.visible = tracked && aligned;
      onPose(site.visible ? "xrApprox" : "lostPose");
      renderer.render(scene, camera);
    });
    return session;
  } catch (e) {
    await session.end().catch(cleanup);
    cleanup();
    throw e;
  }
}
