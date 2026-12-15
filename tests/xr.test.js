import test from "node:test";
import assert from "node:assert/strict";
import { sessionVisible } from "../src/xr.js";

test("WebXRKit follows page visibility while native XR keeps its own state", t => {
  t.after(() => { delete globalThis.document; });
  globalThis.document = { visibilityState: "visible" };
  assert.equal(sessionVisible({}), true);
  assert.equal(sessionVisible({ visibilityState: "visible-blurred" }), false);
  document.visibilityState = "hidden";
  assert.equal(sessionVisible({}), false);
  assert.equal(sessionVisible({ visibilityState: "visible" }), true);
});
