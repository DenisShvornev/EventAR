import "./style.css";
import {
  makeProject,
  uid,
  createObject,
  presets,
  calibrate,
  check,
  validate,
} from "./project.js";
import { importPlan, readModel, prepareAssets, disposeTree } from "./assets.js";
import {
  savedProjects,
  loadLocal,
  saveLocal,
  exportProject,
  readProject,
} from "./storage.js";
import { builtins } from "./presets.js";
import { planNorth } from "./alignment.js";
import { Gizmo } from "./gizmo.js";
import { PlanView } from "./map.js";
import { SceneView } from "./scene.js";
import { Field } from "./field.js";
import { message } from "./i18n.js";

const $ = (id) => document.getElementById(id);
let lang = navigator.language.startsWith("ru") ? "ru" : "en";
try {
  lang = localStorage.getItem("eventar-lang") || lang;
} catch {
  /* storage is optional */
}
const t = (key) => message(key, lang);
let project,
  revision = null,
  dirty = false,
  selected,
  view,
  scene,
  recent = [],
  working = false;
let noticeTimer, noticeKey;
const native = builtins();
let models = new Map(native);
const selectedObject = () => project?.objects.find((o) => o.id === selected);
const gizmo = new Gizmo($("gizmo"), {
  selected: selectedObject,
  in3D: () => view === "3d",
  ground: e => view === "2d" ? map.world(e) : scene?.world(e),
  preview: o => {
    if (view === "2d") map.preview(o);
    else scene.preview(o);
  },
  finish: commit => { if (commit) changed(); else render(); },
});
function positionGizmo() {
  const o = selectedObject();
  const active = o && !$("editor").hidden && map.mode === "navigate";
  gizmo.position(active ? (view === "2d" ? map.screen(o) : scene?.screen(o)) : null);
}
const map = new PlanView($("map"), {
  select,
  positionGizmo,
  point,
  grid: (n) => {
    $("gridLabel").textContent = t("grid") + " " + n + " " + t("m");
  },
});
const field = new Field({
  t,
  back: (v) => {
    $("editor").hidden = false;
    switchView(v);
  },
  exportFile: download,
});

function notice(key, delay = 6000) {
  clearTimeout(noticeTimer);
  noticeKey = key;
  $("notice").textContent = t(key);
  $("notice").hidden = false;
  noticeTimer = setTimeout(() => {
    $("notice").hidden = true;
  }, delay);
}
async function busy(task, fallback) {
  if (working) return;
  working = true;
  const roots = [$("editor"), $("home")];
  roots.forEach((n) => (n.inert = true));
  try {
    await task();
  } catch (e) {
    notice(t(e.message) ? e.message : fallback);
  } finally {
    working = false;
    roots.forEach((n) => (n.inert = false));
  }
}
function translate() {
  renderRelease();
  $("lang").value = lang;
  document.documentElement.lang = lang;
  document
    .querySelectorAll("[data-t]")
    .forEach((n) => (n.textContent = t(n.dataset.t)));
  for (const handle of document.querySelectorAll("[data-tip]")) {
    handle.title = t(handle.dataset.tip);
    handle.setAttribute("aria-label", handle.title);
  }
  if (noticeKey) $("notice").textContent = t(noticeKey);
  drawRecent();
  if (project) render();
  field.update();
}
$("lang").onchange = (e) => {
  lang = e.target.value;
  try {
    localStorage.setItem("eventar-lang", lang);
  } catch {}
  translate();
};
function drawRecent() {
  const box = $("recents");
  box.replaceChildren();
  if (!recent.length) box.textContent = t("noSaved");
  for (const item of recent) {
    const b = document.createElement("button");
    b.textContent =
      t("localOpen") +
      " · " +
      item.name +
      " · " +
      new Date(item.time).toLocaleString(lang);
    b.onclick = () =>
      busy(async () => {
        const row = await loadLocal(item.id);
        validate(row.project);
        const assets = await prepareAssets(row.project);
        openEditor(
          row.project,
          assets,
          row.project.plan ? "2d" : "3d",
          row.revision,
        );
      }, "badProject");
    box.append(b);
  }
}
async function refreshRecent() {
  try {
    recent = await savedProjects();
    drawRecent();
  } catch {
    notice("localMissing");
  }
}
function selectOptions(node, rows, value) {
  node.replaceChildren(...rows.map(([id, name]) => new Option(name, id)));
  if (rows.some(([id]) => id === value)) node.value = value;
}
function openEditor(p, assets, mode, rev = null) {
  for (const [id, m] of models) if (!native.has(id)) disposeTree(m.unit);
  project = p;
  revision = rev;
  dirty = false;
  if (!rev) markDirty();
  models = new Map([...native, ...assets]);
  selected = p.objects[0]?.id;
  $("home").hidden = true;
  $("editor").hidden = false;
  $("projectName").value = p.name;
  $("planPanel").open = !!p.plan;
  map.p = p;
  resetTool();
  switchView(mode, true);
}
let saveTimer, saving = false, changeNumber = 0;
function markDirty() {
  dirty = true;
  changeNumber++;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(autosave, 250);
}
async function autosave() {
  if (saving || !dirty) return;
  saving = true;
  const current = project, version = changeNumber;
  try {
    const next = await saveLocal(structuredClone(current), revision);
    if (project === current) {
      revision = next;
      dirty = version !== changeNumber;
      stateLabel();
    }
  } catch (error) {
    if (project === current)
      notice(error.message === "saveConflict" ? "saveConflict" : "saveFailed");
  } finally {
    saving = false;
    if (dirty && version !== changeNumber) autosave();
  }
}
function stateLabel() {
  $("saveState").textContent = t(dirty ? "dirty" : "saved");
}
function changed() {
  markDirty();
  render();
}
function resetTool() {
  map.mode = "navigate";
  map.points = [];
}
function render(editing) {
  stateLabel();
  const o = selectedObject();
  selectOptions(
    $("asset"),
    [
      ...Object.keys(presets).map((k) => [k, t(k)]),
      ...project.assets.map((a) => [a.id, a.name]),
    ],
    $("asset").value,
  );
  selectOptions(
    $("object"),
    project.objects.length
      ? project.objects.map((i) => [i.id, i.name])
      : [["", t("none")]],
    selected,
  );
  $("object").disabled = !o;
  $("transform").hidden = !o;
  $("focus").disabled = !o;
  if (o) {
    if (editing !== $("objName")) $("objName").value = o.name;
    const neighbors = project.objects
      .filter((n) => n.id !== o.id)
      .map((n) => ({ name: n.name, d: Math.hypot(n.x - o.x, n.z - o.z) }))
      .sort((a, b) => a.d - b.d);
    $("distances").textContent = neighbors.length
      ? t("distance") +
        " · " +
        neighbors[0].name +
        " · " +
        neighbors[0].d.toFixed(2) +
        " " +
        t("m")
      : "";
  }
  $("scale").disabled = !project.plan;
  const b = project.plan;
  $("planInfo").textContent = b
    ? [
        b.source,
        b.page && t("page") + " " + b.page,
        t(b.calibrated ? "checkedScale" : "unchecked"),
        Number(b.mpp.toPrecision(5)) + " " + t("perPixel"),
      ]
        .filter(Boolean)
        .join(" · ")
    : t("noPlan");
  const north = planNorth(project);
  if (view === "2d") showNorth(north);
  $("gesture").textContent = t(
    map.mode === "scale"
      ? map.points.length
        ? "pointTwo"
        : "pointOne"
      : o ? "gizmoHelp" : view === "2d"
          ? "panHelp"
          : "orbitHelp",
  );
  $("topView").setAttribute("aria-pressed", String(view === "2d"));
  $("threeView").setAttribute("aria-pressed", String(view === "3d"));
  map.p = project;
  map.selected = selected;
  if (view === "2d") map.draw();
  else if (scene) {
    scene.set(project, models, selected);
    $("gridLabel").textContent =
      t("grid") + " " + scene.grid.scale.x * 10 + " " + t("m");
  }
}
function showNorth(angle) {
  $("northArrow").style.transform = "rotate(" + angle + "deg)";
}
function switchView(next, fit = false) {
  toggleNorth(false);
  const previous = view;
  view = next;
  resetTool();
  $("map").hidden = next !== "2d";
  $("scene").hidden = next !== "3d";
  // SVG elements do not reflect HTMLElement.hidden in every browser.
  $("map").toggleAttribute("hidden", next !== "2d");
  if (next === "3d" && !scene) {
    try {
      scene = new SceneView($("scene"), { select, positionGizmo, compass: showNorth });
    } catch {
      notice("noWebGL");
      switchView("2d", true);
      return;
    }
  }
  if (next === "3d") scene.resize();
  render();
  if (fit || previous !== next) fitView();
}
function fitView(object) {
  if (view === "2d") map.fit(object);
  else scene.fit(object);
}
function select(id) {
  selected = id;
  resetTool();
  render();
}
const badge = $("northBadge"), dial = $("northDial"), angle = $("northAngle");
const northForm = $("northForm");
let dialPointer;
function updateNeedle() {
  if (angle.validity.valid)
    $("northNeedle").setAttribute("transform", "rotate(" + angle.valueAsNumber + " 60 60)");
}
function toggleNorth(open) {
  dialPointer = undefined;
  northForm.hidden = !open;
  badge.setAttribute("aria-expanded", String(open));
  if (open) {
    angle.value = planNorth(project);
    updateNeedle();
  }
}
badge.onclick = () => toggleNorth(northForm.hidden);
document.addEventListener("pointerdown", e => {
  if (!northForm.hidden && !$("northControl").contains(e.target)) toggleNorth(false);
});
document.addEventListener("keydown", e => {
  if (!northForm.hidden && e.key === "Escape") {
    toggleNorth(false);
    badge.focus();
  }
});
function pointNeedle(e) {
  if (e.pointerId !== dialPointer) return;
  const rect = dial.getBoundingClientRect();
  const dx = e.clientX - rect.left - rect.width / 2;
  const dy = e.clientY - rect.top - rect.height / 2;
  if (Math.hypot(dx, dy) < 5) return;
  angle.value = Math.round(Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
  updateNeedle();
}
dial.onpointerdown = e => {
  if (!e.isPrimary || e.button !== 0) return;
  dialPointer = e.pointerId;
  dial.setPointerCapture(e.pointerId);
  pointNeedle(e);
};
dial.onpointermove = pointNeedle;
dial.onlostpointercapture = e => {
  if (dialPointer === e.pointerId) dialPointer = undefined;
};
angle.oninput = updateNeedle;
northForm.onsubmit = e => {
  e.preventDefault();
  project.northAngle = angle.valueAsNumber % 360;
  toggleNorth(false);
  changed();
  badge.focus({ preventScroll: true });
};
function point(pos) {
  map.points.push(pos);
  if (map.points.length === 2) {
    if (
      Math.hypot(map.points[0].x - pos.x, map.points[0].z - pos.z) < 0.000001
    ) {
      map.points.pop();
      notice("badScale");
    } else {
      $("meters").value = "";
      $("scaleDlg").showModal();
      $("meters").focus();
    }
  }
  render();
}
function add(asset) {
  const name = native.has(asset)
    ? t(asset)
    : project.assets.find((a) => a.id === asset).name;
  const origin = view === "3d" ? scene.controls.target : map;
  const o = createObject(
    asset,
    name + " " + (project.objects.length + 1),
    models.get(asset).size,
    origin.x,
    origin.z,
  );
  project.objects.push(o);
  selected = o.id;
  resetTool();
  changed();
}
function download() {
  try {
    exportProject(project);
    notice("exported");
  } catch {
    notice("badProject");
  }
}
function canLeave() {
  return !dirty || confirm(t("discard"));
}
function inputFile(button, input) {
  $(button).onclick = () => $(input).click();
}
function receive(input, fn, err) {
  $(input).onchange = (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    busy(async () => {
      notice("loading", 60000);
      await fn(f);
      if (noticeKey === "loading") $("notice").hidden = true;
    }, err);
  };
}
function budget(plan, assets) {
  const bytes =
    (plan?.image.length || 0) + assets.reduce((n, a) => n + a.glb.length, 0);
  check(bytes < 90 * 1024 * 1024, "projectLarge");
}
$("newProject").onclick = () =>
  openEditor(makeProject(t("untitled")), new Map(), "2d");
$("changePlan").onclick = () => {
  $("importDlg").showModal();
};
$("choosePlan").onclick = () => {
  $("importDlg").close();
  $("planInput").click();
};
receive(
  "planInput",
  async (f) => {
    const plan = await importPlan(f);
    budget(plan, project.assets);
    if (!project.plan || confirm(t("replacePlan"))) {
      project.plan = plan;
      markDirty();
      switchView("2d", true);
    }
  },
  "badFile",
);
inputFile("modelFile", "glbInput");
receive(
  "glbInput",
  async (f) => {
    const m = await readModel(f),
      asset = { id: uid(), name: f.name, glb: m.glb };
    try {
      budget(project.plan, [...project.assets, asset]);
    } catch (e) {
      disposeTree(m.unit);
      throw e;
    }
    project.assets.push(asset);
    models.set(asset.id, m);
    add(asset.id);
    $("asset").value = asset.id;
  },
  "badFile",
);
inputFile("openFile", "projectInput");
inputFile("editorImport", "projectInput");
receive(
  "projectInput",
  async (f) => {
    const p = await readProject(f),
      assets = await prepareAssets(p);
    if (!project || canLeave()) {
      openEditor(p, assets, p.plan ? "2d" : "3d");
      notice("imported");
    } else for (const m of assets.values()) disposeTree(m.unit);
  },
  "badProject",
);
$("export").onclick = download;
$("homeBtn").onclick = () => {
  if (!project || working || !canLeave()) return;
  project = null;
  dirty = false;
  $("editor").hidden = true;
  $("home").hidden = false;
  refreshRecent();
};
$("projectName").oninput = (e) => {
  project.name = e.target.value.trim() || t("untitled");
  markDirty();
  stateLabel();
};
$("projectName").onblur = () => {
  $("projectName").value = project.name;
};
$("fieldBtn").onclick = () => {
  $("editor").hidden = true;
  field.open(project, models);
};
$("scale").onclick = () => {
  if (map.mode === "scale") {
    resetTool();
    render();
    return;
  }
  switchView("2d");
  map.mode = "scale";
  render();
  $("map").scrollIntoView({ block: "nearest" });
};
$("scaleForm").onsubmit = (e) => {
  e.preventDefault();
  try {
    calibrate(project, ...map.points, $("meters").valueAsNumber);
    markDirty();
    $("scaleDlg").close();
    resetTool();
    render();
    fitView();
  } catch {
    notice("badScale");
  }
};
$("scaleDlg").addEventListener("close", () => {
  resetTool();
  render();
});
document
  .querySelectorAll("[data-close]")
  .forEach((b) => (b.onclick = () => $(b.dataset.close).close()));
$("topView").onclick = () => switchView("2d");
$("threeView").onclick = () => switchView("3d");
$("fit").onclick = () => fitView();
$("focus").onclick = () => fitView(selectedObject());
function zoom(factor) {
  if (view === "2d") map.magnify(factor);
  else {
    const target = scene.controls.target;
    scene.camera.position.sub(target).divideScalar(factor).add(target);
    scene.controls.update();
  }
}
$("zoomIn").onclick = () => zoom(1.3);
$("zoomOut").onclick = () => zoom(1 / 1.3);
$("addObject").onclick = () => add($("asset").value);
$("object").onchange = (e) => select(e.target.value);
$("remove").onclick = () => {
  project.objects = project.objects.filter((o) => o.id !== selected);
  selected = project.objects.at(-1)?.id;
  resetTool();
  changed();
};
$("objName").oninput = (e) => {
  const name = e.target.value.trim();
  if (!name) return;
  selectedObject().name = name;
  markDirty();
  render(e.target);
};
$("objName").onblur = (e) => {
  if (selectedObject()) e.target.value = selectedObject().name;
};
$("transform").onsubmit = e => { e.preventDefault(); document.activeElement?.blur(); };
window.addEventListener("beforeunload", (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = "";
  }
});
const build = $("release").dataset.build;
$("buildId").textContent = build;
let releaseState = "checkingBuild";
let published = "";
function renderRelease() {
  $("releaseState").textContent = t(releaseState) +
    (releaseState === "otherBuild" ? " " + published : "");
  $("reloadBuild").hidden = releaseState !== "otherBuild";
}
async function checkBuild() {
  if (document.hidden || $("checkBuild").disabled) return;
  $("checkBuild").disabled = true;
  try {
    const response = await fetch("./version.json?t=" + Date.now(), {
      cache: "no-store", signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error();
    published = (await response.json()).build;
    if (typeof published !== "string" || !published) throw new Error();
    releaseState = published === build ? "liveBuild" : "otherBuild";
  } catch {
    releaseState = "unknownBuild";
  } finally {
    $("checkBuild").disabled = false;
    renderRelease();
  }
}
$("release").hidden = !import.meta.env.PROD;
if (import.meta.env.PROD) {
  $("checkBuild").onclick = checkBuild;
  $("reloadBuild").onclick = () => {
    const url = new URL(location.href);
    url.searchParams.set("update", Date.now());
    location.assign(url);
  };
  document.addEventListener("visibilitychange", checkBuild);
  window.addEventListener("online", checkBuild);
  setInterval(checkBuild, 60000);
  checkBuild();
}
translate();
refreshRecent();
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("./sw.js", { updateViaCache: "none" })
    .then(() => navigator.serviceWorker.ready)
    .then(() => {
      $("offline").dataset.t = "offlineReady";
      $("offline").textContent = t("offlineReady");
    })
    .catch(() => {});
}
