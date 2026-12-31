import { Compass } from "./compass.js";
import { walkAR } from "./xr.js";
const $ = (id) => document.getElementById(id);
export class Field {
  constructor({ t, back, exportFile }) {
    this.t = t;
    this.back = back;
    $("worldExit").onclick = () => this.session?.end();
    $("startAR").onclick = () => this.start();
    $("sightNorth").onclick = () => { this.sightedAt = performance.now(); };
    $("compassForm").onsubmit = event => {
      event.preventDefault();
      this.enableCompass();
    };
    $("headingCorrection").oninput = () => this.clearCompass();
    $("field3D").onclick = () => this.exit("3d");
    $("field2D").onclick = () => this.exit("2d");
    $("fieldExport").onclick = exportFile;
    $("field").addEventListener("beforexrselect", (e) => e.preventDefault());
  }
  async open(p, models) {
    this.project = p;
    this.models = models;
    this.world = false;
    this.launch = walkAR;
    this.capable = false;
    this.checked = false;
    this.pose = null;
    this.sightedAt = null;
    $("headingCorrection").value = "";
    $("compassSettings").open = false;
    this.clearCompass();
    this.starting = false;
    const run = (this.run = Symbol());
    $("field").hidden = false;
    this.update();
    let capable = false;
    try {
      capable = !!(await navigator.xr?.isSessionSupported("immersive-ar"));
    } catch { /* No spatial AR provider is available. */ }
    if (this.run === run) {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      if (!capable && ios && window.isSecureContext && navigator.mediaDevices?.getUserMedia) {
        this.world = true;
        this.pose = "worldLoading";
        this.update();
        try {
          const world = await import("./ios-world.js");
          await world.prepareWorld();
          if (run !== this.run) return;
          this.launch = world.startWorld;
          this.pose = "worldReady";
          capable = true;
        } catch {
          if (run !== this.run) return;
          this.pose = "worldDownload";
        }
      }
      this.capable = capable;
      this.checked = true;
      this.update();
    }
  }
  clearCompass() {
    this.compass?.close();
    this.compass = null;
    this.compassStatus = null;
    $("compassState").textContent = "";
  }
  async enableCompass() {
    this.clearCompass();
    const compass = this.compass = new Compass($("headingCorrection").valueAsNumber);
    let allowed = false;
    try { allowed = await compass.listen(); } catch { /* permission or sensor unavailable */ }
    if (compass !== this.compass) return;
    this.compassStatus = allowed ? "compassWaiting" : "compassDenied";
    this.update();
  }
  getHeading(now, aligned) {
    if (this.sightedAt !== null) {
      const age = now - this.sightedAt;
      this.sightedAt = null;
      if (age >= 0 && age < 300) return { heading: 0, manual: true };
    }
    const heading = aligned ? null : this.compass?.read(now);
    return Number.isFinite(heading) ? { heading, manual: false } : null;
  }
  update() {
    if (!this.run) return;
    const t = this.t,
      p = this.project;
    $("worldInfo").hidden = !this.world;
    $("worldExit").hidden = !this.world || !this.session;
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
    $("sightNorth").hidden = !this.session || (this.world &&
      !["aimNorth", "northCompass", "northSighted"].includes(this.pose));
    $("compassState").textContent = this.compassStatus ? t(this.compassStatus) : "";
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
    this.sightedAt = null;
    this.update();
    try {
      let ended = false;
      const session = await this.launch({
        overlay: $("field"),
        project: this.project,
        models: this.models,
        showNorth: angle => {
          if (run !== this.run) return;
          $("arNorth").hidden = angle === null;
          if (angle !== null) $("arNorthArrow").style.transform = "rotate(" + angle + "deg)";
        },
        getHeading: (now, aligned) => this.getHeading(now, aligned),
        onPose: (key) => {
          if (run === this.run && key !== this.pose) {
            this.pose = key;
            this.update();
          }
        },
        onEnd: (reason) => {
          ended = true;
          if (run === this.run) {
            this.session = null;
            $("arNorth").hidden = true;
            $("field").classList.remove("immersive");
            if (this.pose !== "resetXR") this.pose = reason || "xrEnded";
            this.update();
          }
        },
      });
      if (run !== this.run) {
        await session.end();
        return;
      }
      if (ended) return;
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
    $("arNorth").hidden = true;
    this.clearCompass();
    $("sightNorth").hidden = true;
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
