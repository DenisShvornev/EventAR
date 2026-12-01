// Align plan-up (-Z) with the horizontal component of the viewer's gaze.
export function registerSite(viewer, forward, sitePosition) {
  if (Math.hypot(forward.x, forward.z) <= 0.25) return null;
  const yaw = Math.atan2(-forward.x, -forward.z);
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return {
    yaw,
    x: viewer.x - c * sitePosition.x - s * sitePosition.z,
    z: viewer.z + s * sitePosition.x - c * sitePosition.z,
  };
}
