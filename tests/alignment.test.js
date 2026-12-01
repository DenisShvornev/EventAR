import test from "node:test";
import assert from "node:assert/strict";
import { registerSite } from "../src/alignment.js";
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8);
test("registered site maps the observer to the starting XR position and preserves distance and heading", () => {
  const start = { x: 22, z: -50 },
    viewer = { x: 8, z: 3 };
  for (const gaze of [
    { x: 1, z: 0 },
    { x: 0, z: -1 },
    { x: 0.6, z: 0.8 },
  ]) {
    const site = registerSite(viewer, gaze, start);
    const world = (p) => ({
      x: site.x + Math.cos(site.yaw) * p.x + Math.sin(site.yaw) * p.z,
      z: site.z - Math.sin(site.yaw) * p.x + Math.cos(site.yaw) * p.z,
    });
    near(world(start).x, viewer.x);
    near(world(start).z, viewer.z);
    const far = world({ x: start.x, z: start.z - 500 });
    near(far.x - viewer.x, gaze.x * 500);
    near(far.z - viewer.z, gaze.z * 500);
  }
  assert.equal(registerSite(viewer, { x: 0, z: 0 }, start), null);
});
