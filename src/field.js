import { walkAR } from "./xr.js";
const $ = (id) => document.getElementById(id);
export class Field {
  constructor({ t, back, exportFile }) {
    this.t = t;
    this.back = back;
    $("startAR").onclick = () => this.start();
    $("field3D").onclick = () => this.exit("3d");
    $("field2D").onclick = () => this.exit("2d");
    $("fieldExport").onclick = exportFile;
    $("field").addEventListener("beforexrselect", (e) => e.preventDefault());
  }
  async open(p, models) {
    this.project = p;
    this.models = models;
    this.capable = false;
    this.checked = false;
    this.pose = null;
    this.starting = false;
    const run = (this.run = Symbol());
    $("field").hidden = false;
    this.update();
    let capable = false;
    try {
      capable = !!(await navigator.xr?.isSessionSupported("immersive-ar"));
    } catch { /* No spatial AR provider is available. */ }
    if (this.run === run) {
      this.capable = capable;
      this.checked = true;
      this.update();
    }
  }
  update() {
    if (!this.run) return;
    const t = this.t,
      p = this.project;
    $("xrState").textContent = t(
      this.pose ||
        (!window.isSecureContext
          ? "needHTTPS"
          : !this.checked
            ? "checking"
            : this.capable
              ? "xrReady"
              : "noXR"),
    );
    $("fieldScale").textContent = p.plan
      ? t(p.plan.calibrated ? "checkedScale" : "unchecked") + " · " +
        Number(p.plan.mpp.toPrecision(5)) + " " + t("perPixel")
      : t("noPlan");
    $("startAR").disabled = !this.capable || !!this.session || this.starting;
    $("fieldObjects").replaceChildren();
    for (const o of p.objects) {
      const li = document.createElement("li");
      li.textContent = `${o.name} · ${Math.hypot(o.x, o.z).toFixed(1)} ${t("m")}`;
      $("fieldObjects").append(li);
    }
  }
  async start() {
    if ($("startAR").disabled) return;
    const run = this.run;
    this.starting = true;
    this.update();
    try {
      const session = await walkAR({
        overlay: $("field"),
        project: this.project,
        models: this.models,
        onPose: (key) => {
          if (run === this.run && key !== this.pose) {
            this.pose = key;
            this.update();
          }
        },
        onEnd: () => {
          if (run === this.run) {
            this.session = null;
            $("field").classList.remove("immersive");
            if (this.pose !== "resetXR") this.pose = "xrEnded";
            this.update();
          }
        },
      });
      if (run !== this.run) {
        await session.end();
        return;
      }
      this.session = session;
      $("field").classList.add("immersive");
    } catch (e) {
      if (run === this.run)
        this.pose = ["SecurityError", "NotAllowedError"].includes(e.name)
          ? "cameraDenied"
          : "xrFailed";
    } finally {
      if (run === this.run) {
        this.starting = false;
        this.update();
      }
    }
  }
  async close() {
    this.run = null;
    if (this.session) await this.session.end().catch(() => {});
    this.session = null;
    $("field").classList.remove("immersive");
    $("field").hidden = true;
  }
  async exit(view) {
    await this.close();
    this.back(view);
  }
}
