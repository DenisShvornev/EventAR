import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { check } from "./project.js";

const MiB = 1024 * 1024;
export function dataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("badFile"));
    reader.readAsDataURL(blob);
  });
}
export async function decodeImage(url) {
  const img = new Image();
  img.src = url;
  await img.decode();
  check(img.naturalWidth && img.naturalHeight, "badFile");
  return img;
}
export async function importPlan(file) {
  check(file.size <= 24 * MiB, "largeFile");
  const ext = file.name.split(".").pop().toLowerCase();
  let canvas,
    page = null;
  if (ext === "pdf") {
    const pdf = await import("pdfjs-dist");
    const { default: worker } = await import(
      "pdfjs-dist/build/pdf.worker.min.mjs?url"
    );
    pdf.GlobalWorkerOptions.workerSrc = worker;
    const task = pdf.getDocument({
      data: await file.arrayBuffer(),
      isEvalSupported: false,
      useSystemFonts: true,
      useWasm: false,
    });
    try {
      const doc = await task.promise;
      const first = await doc.getPage(1);
      const base = first.getViewport({ scale: 1 });
      const viewport = first.getViewport({
        scale: Math.min(2, 3072 / Math.max(base.width, base.height)),
      });
      canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await first.render({
        canvas,
        canvasContext: canvas.getContext("2d"),
        viewport,
      }).promise;
      page = 1;
    } finally {
      await task.destroy();
    }
  } else {
    check(["jpg", "jpeg", "png", "webp"].includes(ext), "planType");
    const url = URL.createObjectURL(file);
    try {
      const img = await decodeImage(url);
      const scale = Math.min(
        1,
        3072 / Math.max(img.naturalWidth, img.naturalHeight),
      );
      canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  return {
    source: file.name,
    page,
    image: canvas.toDataURL("image/png"),
    width: canvas.width,
    height: canvas.height,
    mpp: 100 / Math.max(canvas.width, canvas.height),
    calibrated: false,
  };
}
export function disposeTree(root) {
  const resources = new Set();
  root.traverse((n) => {
    if (n.geometry) resources.add(n.geometry);
    for (const mat of [].concat(n.material || [])) {
      resources.add(mat);
      for (const value of Object.values(mat))
        if (value?.isTexture) resources.add(value);
    }
  });
  for (const r of resources) {
    r.dispose();
    if (r.isTexture) r.image?.close?.();
  }
}
export async function parseModel(buffer) {
  check(buffer.byteLength >= 24 && buffer.byteLength <= 16 * MiB, "modelType");
  const v = new DataView(buffer);
  check(
    v.getUint32(0, true) === 0x46546c67 &&
      v.getUint32(4, true) === 2 &&
      v.getUint32(8, true) === buffer.byteLength &&
      v.getUint32(16, true) === 0x4e4f534a,
    "modelType",
  );
  const json = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, 20, v.getUint32(12, true))),
  );
  check(
    json.asset?.version === "2.0" &&
      json.buffers?.length === 1 &&
      !("uri" in json.buffers[0]),
    "embeddedOnly",
  );
  check(
    (json.images ?? []).every(
      (i) =>
        Number.isInteger(i.bufferView) &&
        !("uri" in i) &&
        ["image/png", "image/jpeg"].includes(i.mimeType),
    ),
    "embeddedOnly",
  );
  check(
    !(json.skins?.length || json.animations?.length) &&
      !(json.meshes ?? []).some((m) =>
        m.primitives.some((p) => p.targets?.length || (p.mode ?? 4) !== 4),
      ),
    "staticOnly",
  );
  const allowed = ["KHR_materials_unlit", "KHR_texture_transform"];
  check(
    (json.extensionsUsed ?? []).every((e) => allowed.includes(e)),
    "staticOnly",
  );
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url) => {
    check(url.startsWith("blob:"), "embeddedOnly");
    return url;
  });
  const result = await new GLTFLoader(manager).parseAsync(buffer, "");
  const root = result.scene;
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root, true);
  const size = box.getSize(new THREE.Vector3());
  if (!size.toArray().every((n) => Number.isFinite(n) && n > 0)) {
    disposeTree(root);
    throw new Error("flatModel");
  }
  const center = box.getCenter(new THREE.Vector3());
  const offset = new THREE.Group();
  offset.position.set(-center.x, -box.min.y, -center.z);
  offset.add(root);
  const unit = new THREE.Group();
  unit.scale.set(1 / size.x, 1 / size.y, 1 / size.z);
  unit.add(offset);
  return { unit, size: [size.x, size.y, size.z] };
}
export async function readModel(file) {
  check(file.name.toLowerCase().endsWith(".glb"), "modelType");
  check(file.size <= 16 * MiB, "largeFile");
  const buffer = await file.arrayBuffer();
  const native = await parseModel(buffer);
  return {
    ...native,
    glb: await dataUrl(new Blob([buffer], { type: "model/gltf-binary" })),
  };
}
export async function prepareAssets(p) {
  const models = new Map();
  try {
    if (p.plan) {
      const img = await decodeImage(p.plan.image);
      check(
        img.naturalWidth === p.plan.width &&
          img.naturalHeight === p.plan.height,
      );
    }
    for (const a of p.assets) {
      const buffer = await (await fetch(a.glb)).arrayBuffer();
      models.set(a.id, await parseModel(buffer));
    }
    return models;
  } catch (error) {
    for (const m of models.values()) disposeTree(m.unit);
    throw error;
  }
}
