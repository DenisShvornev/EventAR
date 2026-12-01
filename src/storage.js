import { check, validate, uid } from "./project.js";

let database;
function open() {
  if (!database)
    database = new Promise((resolve, reject) => {
      const request = indexedDB.open("eventar-local", 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore("projects", { keyPath: "id" });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        database = null;
        reject(request.error);
      };
    });
  return database;
}
export async function savedProjects() {
  const db = await open();
  return new Promise((resolve, reject) => {
    const rows = [];
    const req = db.transaction("projects").objectStore("projects").openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor) return resolve(rows.sort((a, b) => b.time - a.time));
      const { id, time, project } = cursor.value;
      rows.push({ id, time, name: project.name });
      cursor.continue();
    };
    req.onerror = () => reject(req.error);
  });
}
export async function loadLocal(id) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = db.transaction("projects").objectStore("projects").get(id);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export async function saveLocal(project, revision) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("projects", "readwrite");
    const store = tx.objectStore("projects");
    const req = store.get(project.id);
    const next = uid();
    let conflict = false;
    req.onsuccess = () => {
      if ((req.result?.revision ?? null) !== revision) {
        conflict = true;
        tx.abort();
        return;
      }
      store.put({ id: project.id, time: Date.now(), revision: next, project });
    };
    tx.oncomplete = () => resolve(next);
    tx.onabort = () =>
      reject(new Error(conflict ? "saveConflict" : "saveFailed"));
    tx.onerror = () => reject(new Error("saveFailed"));
  });
}
export function exportProject(p) {
  validate(p);
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(p)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download =
    (p.name.replace(/[<>:"/\\|?*]/g, "_") || "project") + ".eventar.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export async function readProject(file) {
  check(file.size <= 96 * 1024 * 1024, "projectLarge");
  const p = validate(JSON.parse(await file.text()));
  p.id = uid();
  return p;
}
