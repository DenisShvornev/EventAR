import { bounds } from "./project.js";
import { sitePosition, quality, outside } from "./geo.js";
import { walkAR } from "./xr.js";
const $ = (id) => document.getElementById(id);
export class Field {
  constructor({ t, back, refine, exportFile }) {
    this.t = t;
    this.back = back;
    this.refine = refine;
    $("locate").onclick = () => this.locate();
    $("startAR").onclick = () => this.start();
    $("field3D").onclick = () => this.exit("3d");
    $("field2D").onclick = () => this.exit("2d");
    $("fieldExport").onclick = exportFile;
    $("refine").onclick = async () => {
      await this.close();
      refine();
    };
    $("field").addEventListener("beforexrselect", (e) => e.preventDefault());
  }
  async open(p, models) {
    this.project = p;
    this.models = models;
    this.capable = false;
    this.checked = false;
    this.fix = null;
    this.error = null;
    this.pose = null;
    this.starting = false;
    const run = (this.run = Symbol());
    $("field").hidden = false;
    this.update();
    this.timer = setInterval(() => this.update(), 3000);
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
  locate() {
    if (!window.isSecureContext || !navigator.geolocation) {
      this.error = "geoUnavailable";
      return this.update();
    }
    this.stopWatch();
    this.fix = null;
    this.error = "waitingGPS";
    this.update();
    const run = this.run;
    this.watch = navigator.geolocation.watchPosition(
      (f) => {
        if (run !== this.run) return;
        this.fix = f;
        this.error = null;
        this.update();
      },
      (e) => {
        if (run !== this.run) return;
        this.fix = null;
        this.error = e.code === 1 ? "geoDenied" : "gpsMissing";
        this.update();
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
    );
  }
  update() {
    if (!this.run) return;
    const t = this.t,
      p = this.project;
    const q = quality(this.fix);
    const pos = this.fix && p.geo ? sitePosition(p.geo, this.fix.coords) : null;
    const far = pos && outside(pos, bounds(p));
    const status = !p.geo ? "noGeo" : this.error || (far ? "far" : q);
    const precision = this.fix?.coords.accuracy;
    $("fieldState").textContent =
      t(status) +
      (Number.isFinite(precision)
        ? " · " + t("gpsRadius") + " " + Math.round(precision) + " " + t("m")
        : "");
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
    $("fieldAnchor").textContent = p.geo
      ? `0,0 → ${p.geo.lat.toFixed(6)}, ${p.geo.lon.toFixed(6)} · ↑ ${p.geo.bearing}°`
      : "";
    $("fieldScale").textContent = p.plan
      ? t(p.plan.calibrated ? "checkedScale" : "unchecked") + " · " +
        Number(p.plan.mpp.toPrecision(5)) + " " + t("perPixel")
      : t("noPlan");
    $("locate").disabled = !p.geo || this.starting || !!this.session;
    $("startAR").disabled =
      !p.geo ||
      q === "unknown" ||
      !!this.error ||
      far ||
      !this.capable ||
      !!this.session ||
      this.starting ||
      !p.objects.length;
    $("fieldObjects").replaceChildren();
    for (const o of p.objects) {
      const li = document.createElement("li");
      let info = "";
      if (pos && q !== "unknown") {
        const dx = o.x - pos.x,
          dz = o.z - pos.z;
        const angle =
          ((Math.atan2(dx, -dz) * 180) / Math.PI + p.geo.bearing + 360) % 360;
        info = ` · ${Math.hypot(dx, dz).toFixed(1)} ${t("m")} · ${angle.toFixed(0)}°`;
      }
      li.textContent = o.name + info;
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
        position: sitePosition(this.project.geo, this.fix.coords),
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
  stopWatch() {
    if (this.watch != null) navigator.geolocation.clearWatch(this.watch);
    this.watch = null;
  }
  async close() {
    this.run = null;
    clearInterval(this.timer);
    this.stopWatch();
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
