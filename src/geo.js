// Short-range tangent plane. X is plan-right, Z is plan-down.
// Bearing describes plan-up clockwise from geographic north.
const rad = Math.PI / 180;
const R = 6371008.8;
export function sitePosition(geo, coords) {
  const dLon = ((coords.longitude - geo.lon + 540) % 360) - 180;
  const east =
    R * dLon * rad * Math.cos(((geo.lat + coords.latitude) * rad) / 2);
  const north = R * (coords.latitude - geo.lat) * rad;
  const a = geo.bearing * rad;
  return {
    x: east * Math.cos(a) - north * Math.sin(a),
    z: -east * Math.sin(a) - north * Math.cos(a),
  };
}
export function quality(fix, now = Date.now()) {
  if (!fix || now - fix.timestamp > 30000) return "unknown";
  if (!Number.isFinite(fix.coords.accuracy) || fix.coords.accuracy > 30)
    return "weak";
  return "approx";
}
export function outside(p, b, margin = 100) {
  return (
    Math.hypot(
      Math.max(b.left - p.x, 0, p.x - b.right),
      Math.max(b.top - p.z, 0, p.z - b.bottom),
    ) > margin
  );
}
