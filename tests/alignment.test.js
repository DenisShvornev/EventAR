import test from "node:test";
import assert from "node:assert/strict";
import { createSessionOrigin, planNorth } from "../src/alignment.js";
import { cameraHeading, Compass } from "../src/compass.js";

const rad = Math.PI / 180;
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} vs ${b}`);

test("any plan arrow points to true north for arbitrary XR axes and entry headings", () => {
  for (const north of [0, 90, 180, 270, 37]) {
    for (const heading of [0, 90, 180, 270, 359]) {
      // XR north itself is offset from the native space's forward axis.
      const xrNorth = 83 * rad;
      const cameraYaw = xrNorth - heading * rad;
      const gaze = { x: -Math.sin(cameraYaw), z: -Math.cos(cameraYaw) };
      const anchor = createSessionOrigin(north)({x:4,z:9}, gaze, heading);
      const northWorldYaw = anchor.yaw - north * rad;
      near(Math.sin(northWorldYaw), Math.sin(xrNorth));
      near(Math.cos(northWorldYaw), Math.cos(xrNorth));
    }
  }
});
test("wait for a reference, retain the first position and keep north fixed while walking and turning", () => {
  const register = createSessionOrigin(90);
  assert.equal(register({x:2,z:5}, {x:0,z:-1}, null), undefined);
  assert.equal(register({x:4,z:9}, {x:0,z:0}, 0, true), undefined);
  const a = register({x:4,z:9}, {x:0,z:-1}, 0, true);
  assert.deepEqual([a.x, a.z], [2,5]);
  assert.equal(register({x:7,z:12}, {x:1,z:0}, 268), a);
  const refined = register({x:7,z:12}, {x:1,z:0}, 0, true);
  near(refined.yaw, 0);
  assert.deepEqual([refined.x, refined.z], [2,5]);
  assert.equal(createSessionOrigin(90)({x:8,z:8}, {x:0,z:-1}, null), undefined);
});
test("legacy plan-up bearing is inverted and an explicit choice takes precedence", () => {
  assert.equal(planNorth({}), 0);
  assert.equal(planNorth({geo:{bearing:65}}), 295);
  assert.equal(planNorth({northAngle:0, geo:{bearing:65}}), 0);
});
test("rear-camera heading accounts for pitch and landscape roll and rejects relative or vertical readings", () => {
  const read = (alpha,beta,gamma) => cameraHeading({absolute:true,alpha,beta,gamma});
  near(read(0,90,0),0);
  near(read(270,60,0),90);
  near(read(0,0,90),270);
  near(read(0,0,-90),90);
  assert.equal(read(45,0,0),null);
  assert.equal(read(null,90,0),null);
  assert.equal(cameraHeading({absolute:false,alpha:30,beta:90,gamma:0}),null);
});
test("compass correction wraps through north and stale or missing readings cannot align the scene", () => {
  const compass = new Compass(8);
  assert.equal(compass.read(100), null);
  compass.heading = 356; compass.time = 100;
  assert.equal(compass.read(110),4);
  assert.equal(compass.read(400),null);
  compass.close();
  assert.equal(compass.read(110),null);
});
