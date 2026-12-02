import test from "node:test";
import assert from "node:assert/strict";
import { createSessionOrigin } from "../src/alignment.js";

test("the plan starts at the viewer's feet and plan-up follows initial gaze", () => {
  for (const forward of [{ x: 1, z: 0 }, { x: 0, z: -1 }, { x: 0.6, z: 0.8 }]) {
    const register = createSessionOrigin();
    const anchor = register({ x: 8, y: 1.65, z: -4 }, forward);
    assert.deepEqual([anchor.x, anchor.z], [8, -4]);
    assert.ok(Math.abs(-Math.sin(anchor.yaw) - forward.x) < 1e-8);
    assert.ok(Math.abs(-Math.cos(anchor.yaw) - forward.z) < 1e-8);
    assert.equal(register({ x: 50, z: 10 }, { x: 0, z: 1 }), anchor);
  }
});
test("looking down delays only heading, and a new session starts at its own position", () => {
  const first = createSessionOrigin();
  assert.equal(first({ x: 4, z: 5 }, { x: 0, z: 0 }), undefined);
  const a = first({ x: 7, z: 9 }, { x: 1, z: 0 });
  assert.deepEqual([a.x, a.z], [4, 5]);
  const b = createSessionOrigin()({ x: 7, z: 9 }, { x: -1, z: 0 });
  assert.deepEqual([b.x, b.z], [7, 9]);
  assert.notEqual(a.yaw, b.yaw);
});
