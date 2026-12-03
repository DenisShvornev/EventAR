import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { planNorth } from "./alignment.js";
import { bounds } from "./project.js";

function setTransform(holder, o) {
  holder.position.set(o.x, 0, o.z);
  holder.rotation.y = (-o.rotation * Math.PI) / 180;
  holder.scale.set(o.w, o.h, o.d);
}
export function layoutObjects(group, p, models) {
  group.clear();
  for (const o of p.objects) {
    const model = models.get(o.asset);
    const mesh = model.unit.clone(true);
    const holder = new T.Group();
    holder.add(mesh);
    setTransform(holder, o);
    holder.userData.id = o.id;
    group.add(holder);
  }
}
export function light(scene) {
  scene.add(new T.HemisphereLight(0xffffff, 0xc0c7ba, 2));
  const sun = new T.DirectionalLight(0xfffaf0, 2.1);
  sun.position.set(6, 10, 5);
  scene.add(sun);
}
export class SceneView {
  constructor(host, actions) {
    this.host = host;
    this.actions = actions;
    this.renderer = new T.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.append(this.renderer.domElement);
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0xe8efec);
    light(this.scene);
    this.camera = new T.PerspectiveCamera(48, 1, 0.05, 20000);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.maxPolarAngle = Math.PI / 2 - 0.01;
    this.controls.addEventListener("change", () => this.render());
    this.objects = new T.Group();
    this.scene.add(this.objects);
    this.grid = new T.GridHelper(100, 10, 0x6d8378, 0xaabbb1);
    this.scene.add(this.grid);
    const canvas = this.renderer.domElement;
    canvas.addEventListener("pointerdown", (e) => {
      this.down = [e.clientX, e.clientY];
    });
    canvas.addEventListener("pointerup", (e) => this.pick(e));
    new ResizeObserver(() => this.resize()).observe(host);
    this.resize();
  }
  resize() {
    const w = this.host.clientWidth,
      h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.render();
  }
  set(p, models, selected) {
    this.p = p;
    layoutObjects(this.objects, p, models);
    if (this.selection) {
      this.scene.remove(this.selection);
      this.selection.dispose();
      this.selection = null;
    }
    const pick = this.objects.children.find((n) => n.userData.id === selected);
    if (pick) {
      this.selection = new T.BoxHelper(pick, 0xa26814);
      this.scene.add(this.selection);
    }
    if (this.plan !== p.plan) {
      this.plan = p.plan;
      if (this.floor) {
        this.scene.remove(this.floor);
        this.floor.geometry.dispose();
        this.floor.material.map.dispose();
        this.floor.material.dispose();
        this.floor = null;
      }
      if (p.plan) {
        const texture = new T.TextureLoader().load(p.plan.image, () =>
          this.render(),
        );
        texture.colorSpace = T.SRGBColorSpace;
        this.floor = new T.Mesh(
          new T.PlaneGeometry(1, 1),
          new T.MeshBasicMaterial({ map: texture }),
        );
        this.floor.rotation.x = -Math.PI / 2;
        this.floor.position.y = -0.035;
        this.scene.add(this.floor);
      }
    }
    if (this.floor)
      this.floor.scale.set(
        p.plan.width * p.plan.mpp,
        p.plan.height * p.plan.mpp,
        1,
      );
    const b = bounds(p);
    this.grid.scale.setScalar(
      Math.max(
        1,
        10 **
          Math.ceil(
            Math.log10(Math.max(b.right - b.left, b.bottom - b.top) / 100),
          ),
      ),
    );
    this.render();
  }
  fit(o) {
    const b = bounds(this.p);
    const span = o
      ? Math.max(o.w, o.h, o.d, 1)
      : Math.max(
          b.right - b.left,
          b.bottom - b.top,
          ...this.p.objects.map((i) => i.h),
          10,
        );
    const target = new T.Vector3(
      o?.x ?? (b.left + b.right) / 2,
      o ? o.h / 2 : 0,
      o?.z ?? (b.top + b.bottom) / 2,
    );
    const dist = (span * 1.35) / Math.min(1, this.camera.aspect);
    this.camera.far = Math.max(20000, dist * 8);
    this.camera.updateProjectionMatrix();
    this.controls.target.copy(target);
    this.camera.position
      .copy(target)
      .add(new T.Vector3(dist * 0.55, dist * 0.7, dist));
    this.controls.update();
    this.render();
  }
  screen(o) {
    const pos = new T.Vector3(o.x, 0, o.z).project(this.camera);
    if (pos.z < -1 || pos.z > 1) return null;
    return {x:(pos.x+1)*this.host.clientWidth/2, y:(1-pos.y)*this.host.clientHeight/2};
  }
  world(e) {
    const ray = this.pointerRay(e);
    return ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0), 0), new T.Vector3());
  }
  preview(o) {
    const holder = this.objects.children.find(item => item.userData.id === o.id);
    if (!holder) return;
    setTransform(holder, o);
    this.selection?.update();
    this.render();
  }
  pick(e) {
    if (
      !this.down ||
      Math.hypot(e.clientX - this.down[0], e.clientY - this.down[1]) > 5
    )
      return;
    const ray = this.pointerRay(e);
    let obj = ray.intersectObjects(this.objects.children, true)[0]?.object;
    while (obj && !obj.userData.id) obj = obj.parent;
    if (obj) this.actions.select(obj.userData.id);
  }
  pointerRay(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ray = new T.Raycaster();
    ray.setFromCamera(
      {
        x: (2 * (e.clientX - rect.left)) / rect.width - 1,
        y: 1 - (2 * (e.clientY - rect.top)) / rect.height,
      },
      this.camera,
    );
    return ray;
  }
  render() {
    if (!this.host.clientWidth) return;
    if (this.p) {
      const forward = this.camera.getWorldDirection(new T.Vector3());
      const bearing = Math.atan2(forward.x, -forward.z) * 180 / Math.PI;
      this.actions.compass(planNorth(this.p) - bearing);
    }
    this.renderer.render(this.scene, this.camera);
    this.actions.positionGizmo();
  }
}
