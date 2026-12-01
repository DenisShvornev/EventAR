import test from "node:test";
import assert from "node:assert/strict";
import {
  makeProject,
  createObject,
  validate,
  calibrate,
  bounds,
  checkGeo,
} from "../src/project.js";
import { sitePosition, quality, outside } from "../src/geo.js";
const eq = (a, b) => assert.ok(Math.abs(a - b) < 0.001, `${a} vs ${b}`);
test("standalone 3D draft round trips with independent instances", () => {
  const p = makeProject("Park");
  p.objects = Array.from({ length: 3 }, () =>
    createObject("tent", "Tent", [3, 2, 4]),
  );
  p.objects[1].rotation = 90;
  p.objects[1].x = 500;
  assert.deepEqual(validate(JSON.parse(JSON.stringify(p))), p);
  assert.equal(p.objects[0].rotation, 0);
  assert.equal(bounds(p).right, 502);
});
test("recalibration fixes image locations and preserves real model size", () => {
  const p = makeProject("Park");
  p.plan = { mpp: 0.1, width: 100, height: 100 };
  p.objects = [createObject("stage", "A", [5, 2, 3], 12, -5)];
  calibrate(p, { x: 2, z: 5 }, { x: 5, z: 9 }, 10);
  assert.equal(p.plan.mpp, 0.2);
  assert.equal(p.plan.calibrated, true);
  assert.deepEqual(
    [p.objects[0].x, p.objects[0].z, p.objects[0].w],
    [24, -10, 5],
  );
  assert.throws(() => calibrate(p, { x: 0, z: 0 }, { x: 0, z: 0 }, 1));
});
test("invalid input, duplicate ids and missing assets rejected", () => {
  const p = makeProject("Park");
  const o = createObject("tent", "Tent", [3, 2, 4]);
  for (const bad of [
    { version: 9 },
    { geo: { lat: 91, lon: 0, bearing: 0 } },
    { objects: [o, o] },
    { objects: [{ ...o, asset: "absent" }] },
    { objects: [{ ...o, w: 0 }] },
    { objects: [{ ...o, x: Infinity }] },
  ])
    assert.throws(() => validate({ ...p, ...bad }));
});
test("geographic anchor at true north, east and across the antimeridian", () => {
  const step = 180 / (Math.PI * 6371008.8);
  for (const metres of [100, 500, 1250]) {
    const g = { lat: 0, lon: 179.9999, bearing: 0 };
    const fix = {
      latitude: 0,
      longitude: ((g.lon + metres * step + 180) % 360) - 180,
    };
    eq(sitePosition(g, fix).x, metres);
    eq(sitePosition({ ...g, bearing: 90 }, fix).z, -metres);
    eq(
      sitePosition(g, { latitude: metres * step, longitude: g.lon }).z,
      -metres,
    );
  }
  assert.throws(() => checkGeo({ lat: 0, lon: 0, bearing: 360 }));
});
test("distance to venue includes distant instances, not just its origin", () => {
  const p = makeProject("Park");
  p.objects = [createObject("stage", "Far", [10, 3, 7], 800, 30)];
  assert.equal(outside({ x: 795, z: 30 }, bounds(p)), false);
  assert.equal(outside({ x: 1500, z: 30 }, bounds(p)), true);
});
test("stale or absent position never reports known accuracy", () => {
  assert.equal(quality(null), "unknown");
  assert.equal(
    quality({ timestamp: 10, coords: { accuracy: 1 } }, 40000),
    "unknown",
  );
  assert.equal(
    quality({ timestamp: 10, coords: { accuracy: 90 } }, 11),
    "weak",
  );
  assert.equal(
    quality({ timestamp: 10, coords: { accuracy: 3 } }, 11),
    "approx",
  );
});
