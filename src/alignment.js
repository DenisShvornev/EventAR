// A session's first tracked position fixes plan (0, 0) on the local floor.
// Wait for a horizontal heading if the camera initially points straight down.
export function createSessionOrigin() {
  let origin;
  let transform;
  return (viewer, forward) => {
    origin ??= { x: viewer.x, z: viewer.z };
    if (!transform && Math.hypot(forward.x, forward.z) > 0.25) {
      transform = { ...origin, yaw: Math.atan2(-forward.x, -forward.z) };
    }
    return transform;
  };
}
