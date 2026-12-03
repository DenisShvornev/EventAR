const rad = Math.PI / 180;

// Clockwise on the plan from its top. Legacy bearing described the inverse:
// the geographic bearing of plan-up. Projects without either value start up.
export function planNorth(project) {
  return project.northAngle ?? (360 - (project.geo?.bearing ?? 0)) % 360;
}

// XR yaw is counterclockwise about +Y. A clockwise plan-north angle or
// clockwise real camera heading therefore adds to the observed camera yaw.
export function createSessionOrigin(northAngle) {
  let origin;
  let transform;
  return (viewer, forward, heading, realign = false) => {
    origin ??= { x: viewer.x, z: viewer.z };
    if ((!transform || realign) && Number.isFinite(heading) && Math.hypot(forward.x, forward.z) > 0.25) {
      const yaw = Math.atan2(-forward.x, -forward.z) + (heading + northAngle) * rad;
      transform = { ...origin, yaw };
    }
    return transform;
  };
}
