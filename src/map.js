import { bounds } from "./project.js";
const NS = "http://www.w3.org/2000/svg";
function svg(tag, attrs, parent) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  parent.append(node);
  return node;
}
export class PlanView {
  constructor(node, actions) {
    this.node = node;
    this.actions = actions;
    this.x = 0;
    this.z = 0;
    this.zoom = 5;
    this.mode = "navigate";
    this.touches = new Map();
    this.resize = new ResizeObserver(() => this.draw());
    this.resize.observe(node);
    node.addEventListener("pointerdown", (e) => this.start(e));
    node.addEventListener("pointermove", (e) => this.move(e));
    node.addEventListener("pointerup", (e) => this.end(e));
    for (const type of ["pointercancel", "lostpointercapture"])
      node.addEventListener(type, e => {
        this.releaseTouch(e);
        if (this.drag?.pointer === e.pointerId) this.drag = null;
      });
    node.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        this.magnify(e.deltaY > 0 ? 0.8 : 1.25);
      },
      { passive: false },
    );
  }
  world(e) {
    const rect = this.node.getBoundingClientRect();
    return {
      x: this.x + (e.clientX - rect.left - rect.width / 2) / this.zoom,
      z: this.z + (e.clientY - rect.top - rect.height / 2) / this.zoom,
    };
  }
  screen(o) {
    return {x:(o.x-this.x)*this.zoom + this.node.clientWidth/2,
      y:(o.z-this.z)*this.zoom + this.node.clientHeight/2};
  }
  touchPair() {
    const [a, b] = this.touches.values();
    return {
      clientX: (a.clientX + b.clientX) / 2,
      clientY: (a.clientY + b.clientY) / 2,
      distance: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
    };
  }
  releaseTouch(e) {
    if (!this.touches.delete(e.pointerId) || !this.pinch) return;
    this.pinch = null;
    this.draw();
  }
  start(e) {
    if (!this.p || e.button !== 0) return;
    if (e.pointerType === "touch") {
      if (this.touches.size >= 2) return;
      this.node.setPointerCapture(e.pointerId);
      this.touches.set(e.pointerId, e);
      if (this.touches.size === 2) {
        const pair = this.touchPair();
        this.pinch = { anchor: this.world(pair), zoom: this.zoom, distance: pair.distance };
        this.drag = null;
        return;
      }
    } else this.node.setPointerCapture(e.pointerId);
    this.drag = {
      pointer: e.pointerId,
      px: e.clientX,
      py: e.clientY,
      x: this.x,
      z: this.z,
      id: e.target.closest("[data-object]")?.dataset.object,
    };
  }
  move(e) {
    if (this.touches.has(e.pointerId)) {
      this.touches.set(e.pointerId, e);
      if (this.pinch) {
        const pair = this.touchPair();
        const { anchor, zoom, distance } = this.pinch;
        this.zoom = this.clampZoom(zoom * pair.distance / distance);
        // Keep the original world point under the moving midpoint.
        const current = this.world(pair);
        this.x += anchor.x - current.x;
        this.z += anchor.z - current.z;
        this.camera();
        return;
      }
    }
    const d = this.drag;
    if (!d || d.pointer !== e.pointerId || this.mode !== "navigate") return;
    this.x = d.x - (e.clientX - d.px) / this.zoom;
    this.z = d.z - (e.clientY - d.py) / this.zoom;
    this.camera();
  }
  end(e) {
    const d = this.drag;
    this.releaseTouch(e);
    if (!d || d.pointer !== e.pointerId) return;
    this.drag = null;
    const pos = this.world(e);
    if (Math.hypot(e.clientX - d.px, e.clientY - d.py) < 6) {
      if (this.mode === "scale") this.actions.point(pos);
      else if (d.id) this.actions.select(d.id);
    }
  }
  clampZoom(zoom) {
    return Math.max(0.005, Math.min(800, zoom));
  }
  magnify(factor) {
    this.zoom = this.clampZoom(this.zoom * factor);
    this.draw();
  }
  fit(object) {
    if (!this.p) return;
    const b = bounds(this.p);
    this.x = object?.x ?? (b.left + b.right) / 2;
    this.z = object?.z ?? (b.top + b.bottom) / 2;
    const rect = this.node.getBoundingClientRect();
    const span = object && Math.max(object.w, object.d) * 2;
    this.zoom = Math.max(
      0.005,
      Math.min(
        (rect.width || 600) / ((span || b.right - b.left) * 1.25),
        (rect.height || 400) / ((span || b.bottom - b.top) * 1.25),
      ),
    );
    this.draw();
  }
  camera() {
    const w = this.node.clientWidth / this.zoom,
      h = this.node.clientHeight / this.zoom;
    if (w && h)
      this.node.setAttribute(
        "viewBox",
        [this.x - w / 2, this.z - h / 2, w, h].join(" "),
      );
    this.actions.positionGizmo();
  }
  preview(o) {
    if (!this.footprint || this.footprint.id !== o.id) return;
    const {node, w, d} = this.footprint;
    node.setAttribute("transform", `translate(${o.x} ${o.z}) rotate(${o.rotation}) scale(${o.w / w} ${o.d / d})`);
    this.actions.positionGizmo();
  }
  draw() {
    const p = this.p;
    if (!p || !this.node.clientWidth) return;
    const n = this.node;
    n.replaceChildren();
    this.camera();
    if (p.plan) {
      const w = p.plan.width * p.plan.mpp,
        h = p.plan.height * p.plan.mpp;
      svg(
        "image",
        { href: p.plan.image, x: -w / 2, y: -h / 2, width: w, height: h },
        n,
      );
    }
    const gridStep = 10 ** Math.floor(Math.log10(100 / this.zoom));
    const defs = svg("defs", {}, n);
    const grid = svg(
      "pattern",
      {
        id: "grid",
        width: gridStep,
        height: gridStep,
        patternUnits: "userSpaceOnUse",
      },
      defs,
    );
    svg(
      "path",
      {
        d: `M ${gridStep} 0 H 0 V ${gridStep}`,
        fill: "none",
        stroke: "#9cafaa",
        "stroke-width": 0.7 / this.zoom,
        opacity: 0.65,
      },
      grid,
    );
    svg(
      "rect",
      {
        x: "-1000000",
        y: "-1000000",
        width: "2000000",
        height: "2000000",
        fill: "url(#grid)",
      },
      n,
    );
    const mark = 7 / this.zoom;
    svg(
      "path",
      {
        d: `M ${-mark} 0 H ${mark} M 0 ${-mark} V ${mark}`,
        stroke: "#282e34",
        "stroke-width": 2 / this.zoom,
      },
      n,
    );
    this.footprint = null;
    for (const o of p.objects) {
      const group = svg(
        "g",
        {
          "data-object": o.id,
          transform: `translate(${o.x} ${o.z}) rotate(${o.rotation})`,
        },
        n,
      );
      svg(
        "rect",
        {
          x: -o.w / 2,
          y: -o.d / 2,
          width: o.w,
          height: o.d,
          fill: o.id === this.selected ? "#e7b053" : "#69988d",
          stroke: "#263e37",
          "stroke-width": 1.5 / this.zoom,
        },
        group,
      );
      svg(
        "path",
        {
          d: `M 0 0 V ${-o.d * 0.43} l ${-o.w * 0.15} ${o.d * 0.18} M 0 ${-o.d * 0.43} l ${o.w * 0.15} ${o.d * 0.18}`,
          fill: "none",
          stroke: "#172b25",
          "stroke-width": 1.8 / this.zoom,
        },
        group,
      );
      svg("title", {}, group).textContent = o.name;
      if (o.id === this.selected) this.footprint = {id:o.id, node:group, w:o.w, d:o.d};
    }
    for (const pos of this.points ?? [])
      svg(
        "circle",
        { cx: pos.x, cy: pos.z, r: 5 / this.zoom, fill: "#c13226" },
        n,
      );
    if (this.user)
      svg(
        "circle",
        {
          cx: this.user.x,
          cy: this.user.z,
          r: 7 / this.zoom,
          fill: "#326dcc",
          stroke: "white",
          "stroke-width": 2 / this.zoom,
        },
        n,
      );
    this.actions.grid(gridStep);
  }
}
