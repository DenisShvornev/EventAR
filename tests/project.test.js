import test from "node:test";
import assert from "node:assert/strict";
import {
  makeProject,
  createObject,
  validate,
  calibrate,
  bounds,
} from "../src/project.js";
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
test("version 1 imports preserve optional legacy metadata and local object positions", () => {
  const p = makeProject("Legacy");
  p.objects = [createObject("stage", "Stage", [8, 2, 4], 20, -40)];
  p.geo = { lat: 55, lon: 37, bearing: 123 };
  assert.deepEqual(validate(structuredClone(p)), p);
  delete p.geo;
  assert.deepEqual(validate(structuredClone(p)), p);
});
