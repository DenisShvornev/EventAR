// All three handles share a screen-space pivot at the object's floor position.
// Translation is projected back onto the floor by the active view.
export class Gizmo {
  constructor(node, actions) {
    this.node = node;
    this.actions = actions;
    node.addEventListener("pointerdown", e => this.start(e));
    node.addEventListener("pointermove", e => this.move(e));
    node.addEventListener("pointerup", e => this.finish(e, true));
    node.addEventListener("lostpointercapture", e => this.finish(e, false));
    node.addEventListener("pointercancel", e => this.finish(e, false));
  }
  position(point) {
    this.node.hidden = !point;
    if (point) {
      this.node.style.left = point.x + "px";
      this.node.style.top = point.y + "px";
    }
  }
  start(e) {
    const handle = e.target.closest("[data-handle]");
    const object = this.actions.selected();
    if (!object || !handle || !e.isPrimary || e.button !== 0 || this.drag) return;
    e.preventDefault();
    const rect = this.node.getBoundingClientRect();
    const ground = this.actions.ground(e);
    if (handle.dataset.handle === "translate" && !ground) return;
    this.drag = {pointer:e.pointerId, kind:handle.dataset.handle, object, ground,
      initial:{x:object.x,z:object.z,w:object.w,h:object.h,d:object.d,rotation:object.rotation},
      px:e.clientX, py:e.clientY, cx:rect.left, cy:rect.top, changed:false};
    handle.setPointerCapture(e.pointerId);
  }
  move(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointer || this.actions.selected() !== d.object) return;
    if (!d.changed && Math.hypot(e.clientX-d.px,e.clientY-d.py) < 2) return;
    const o = d.object, base = d.initial;
    if (d.kind === "translate") {
      const p = this.actions.ground(e);
      if (!p) return;
      o.x = base.x + p.x - d.ground.x;
      o.z = base.z + p.z - d.ground.z;
    } else if (d.kind === "rotate") {
      const delta = Math.atan2(e.clientY-d.cy,e.clientX-d.cx) - Math.atan2(d.py-d.cy,d.px-d.cx);
      o.rotation = ((base.rotation + delta * 180/Math.PI) % 360 + 360) % 360;
    } else {
      const factor = Math.max(0.01, Math.hypot(e.clientX-d.cx,e.clientY-d.cy) / Math.max(1,Math.hypot(d.px-d.cx,d.py-d.cy)));
      o.w = base.w * factor;
      o.d = base.d * factor;
      if (this.actions.in3D()) o.h = base.h * factor;
    }
    d.changed = true;
    this.actions.preview(o);
  }
  finish(e, commit) {
    const d = this.drag;
    if (!d || d.pointer !== e.pointerId) return;
    if (commit) this.move(e);
    this.drag = null;
    if (!d.changed) return;
    if (!commit) Object.assign(d.object, d.initial);
    this.actions.finish(commit);
  }
}
