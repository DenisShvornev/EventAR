export const FORMAT = "EventAR";
export const presets = {
  stage: [10, 2, 6],
  marquee: [6, 3.5, 6],
  tent: [3, 2, 4],
};
export const uid = () =>
  crypto.randomUUID?.() ??
  Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) =>
    n.toString(16),
  ).join("-");
export const makeProject = (name) => ({
  format: FORMAT,
  version: 1,
  id: uid(),
  name,
  plan: null,
  geo: null,
  northAngle: 0,
  assets: [],
  objects: [],
});
export const isNumber = (n) => typeof n === "number" && Number.isFinite(n);
const positive = (n) => isNumber(n) && n > 0;
const label = (s) => typeof s === "string" && s.trim().length > 0;
export function check(ok, code = "badProject") {
  if (!ok) throw new Error(code);
}
export function validate(p) {
  check(
    p?.format === FORMAT && p.version === 1 && label(p.id) && label(p.name),
  );
  check(Array.isArray(p.assets) && Array.isArray(p.objects));
  if ("northAngle" in p) check(isNumber(p.northAngle) && p.northAngle >= 0 && p.northAngle < 360);
  const ids = new Set(Object.keys(presets));
  for (const a of p.assets) {
    check(
      label(a.id) &&
        !ids.has(a.id) &&
        label(a.name) &&
        typeof a.glb === "string",
    );
    check(/^data:model\/gltf-binary;base64,[A-Za-z0-9+/=]+$/.test(a.glb));
    ids.add(a.id);
  }
  const instances = new Set();
  for (const o of p.objects) {
    check(
      label(o.id) && !instances.has(o.id) && ids.has(o.asset) && label(o.name),
    );
    check(
      [o.x, o.z, o.rotation].every(isNumber) && [o.w, o.h, o.d].every(positive),
    );
    instances.add(o.id);
  }
  if (p.plan !== null) {
    const b = p.plan;
    check(
      b &&
        label(b.source) &&
        [b.width, b.height, b.mpp].every(positive) &&
        typeof b.calibrated === "boolean",
    );
    check(b.page === null || (Number.isInteger(b.page) && b.page > 0));
    check(
      typeof b.image === "string" &&
        /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(b.image),
    );
  }
  // Version 1 archives can contain a geographic anchor from the original editor.
  if (p.geo != null) checkGeo(p.geo);
  return p;
}
function checkGeo(g) {
  check(
    g &&
      [g.lat, g.lon, g.bearing].every(isNumber) &&
      Math.abs(g.lat) <= 90 &&
      Math.abs(g.lon) <= 180 &&
      g.bearing >= 0 &&
      g.bearing < 360,
    "badGeo",
  );
}
export function createObject(asset, name, size, x = 0, z = 0) {
  const [w, h, d] = size;
  return { id: uid(), asset, name, x, z, rotation: 0, w, h, d };
}
export function calibrate(p, a, b, meters) {
  const span = Math.hypot(a.x - b.x, a.z - b.z);
  check(p.plan && positive(meters) && span > 0.000001, "badScale");
  const factor = meters / span;
  p.plan.mpp *= factor;
  p.plan.calibrated = true;
  for (const o of p.objects) {
    o.x *= factor;
    o.z *= factor;
  }
}
export function bounds(p) {
  const halfW = p.plan ? (p.plan.width * p.plan.mpp) / 2 : 5;
  const halfD = p.plan ? (p.plan.height * p.plan.mpp) / 2 : 5;
  let left = -halfW,
    right = halfW,
    top = -halfD,
    bottom = halfD;
  for (const o of p.objects) {
    const a = (o.rotation * Math.PI) / 180;
    const dx = (Math.abs(Math.cos(a)) * o.w + Math.abs(Math.sin(a)) * o.d) / 2;
    const dz = (Math.abs(Math.sin(a)) * o.w + Math.abs(Math.cos(a)) * o.d) / 2;
    left = Math.min(left, o.x - dx);
    right = Math.max(right, o.x + dx);
    top = Math.min(top, o.z - dz);
    bottom = Math.max(bottom, o.z + dz);
  }
  return { left, right, top, bottom };
}
