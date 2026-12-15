import * as T from "three";
import { layoutObjects, light } from "./scene.js";
import { createSessionOrigin, planNorth } from "./alignment.js";

export async function walkAR({
  overlay,
  project,
  models,
  getHeading,
  showNorth,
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
    const northAngle = planNorth(project);
    const registerSite = createSessionOrigin(northAngle);
    const forward = new T.Vector3();
    const rotation = new T.Quaternion();
    let alignmentStatus = "aimNorth";
    let aligned = false;
    site.visible = false;
    space.addEventListener?.("reset", () => {
      onPose("resetXR");
      session.end().catch(cleanup);
    });
    session.addEventListener("visibilitychange", () => {
      if (!sessionVisible(session)) onPose("lostPose");
    });
    renderer.setAnimationLoop((_time, frame) => {
      const pose = frame?.getViewerPose(space);
      const tracked =
        !!pose &&
        !pose.emulatedPosition &&
        sessionVisible(session);
      if (tracked) {
        const { orientation, position: viewer } = pose.transform;
        rotation.set(orientation.x, orientation.y, orientation.z, orientation.w);
        forward.set(0, 0, -1).applyQuaternion(rotation);
        const reading = getHeading(performance.now(), aligned);
        const horizontal = Math.hypot(forward.x, forward.z) > 0.25;
        const anchor = registerSite(viewer, forward, reading?.heading, reading?.manual);
        if (reading && horizontal) alignmentStatus = reading.manual ? "northSighted" : "northCompass";
        if (!anchor) alignmentStatus = horizontal ? "aimNorth" : "lookForward";
        if (anchor) {
          site.rotation.y = anchor.yaw;
          site.position.set(anchor.x, 0, anchor.z);
          aligned = true;
        }
      }
      site.visible = tracked && aligned;
      const cameraBearing = Math.atan2(forward.x, -forward.z) * 180 / Math.PI;
      showNorth(site.visible && Math.hypot(forward.x, forward.z) > 0.25
        ? northAngle - site.rotation.y * 180 / Math.PI - cameraBearing
        : null);
      onPose(tracked ? alignmentStatus : "lostPose");
      renderer.render(scene, camera);
    });
    return session;
  } catch (e) {
    await session.end().catch(cleanup);
    cleanup();
    throw e;
  }
}

// WebXRKit lacks XRSession.visibilityState and reference-space reset events.
export function sessionVisible(session) {
  return (session.visibilityState ?? document.visibilityState) === "visible";
}
