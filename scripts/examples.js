// Original, redistributable fixtures. Run from the repository root.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
const dir = "examples/";
mkdirSync(dir, { recursive: true });
function uint(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}
function pngChunk(type, payload) {
  const data = Buffer.concat([Buffer.from(type), payload]);
  let crc = -1;
  for (const byte of data) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return Buffer.concat([uint(payload.length), data, uint(crc ^ -1)]);
}
function png(w, h, color) {
  const raw = Buffer.alloc(h * (w * 3 + 1));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const rgb = color(x, y);
      const start = y * (w * 3 + 1) + 1 + x * 3;
      raw[start] = rgb[0];
      raw[start + 1] = rgb[1];
      raw[start + 2] = rgb[2];
    }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk(
      "IHDR",
      Buffer.concat([uint(w), uint(h), Buffer.from([8, 2, 0, 0, 0])]),
    ),
    pngChunk("IDAT", deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}
const plan = png(1000, 600, (x, y) => {
  if (
    (Math.abs(x - 100) <= 2 || Math.abs(x - 900) <= 2) &&
    Math.abs(y - 300) < 18
  )
    return [31, 60, 54];
  if (Math.abs(y - 300) <= 2 && x >= 100 && x <= 900) return [31, 60, 54];
  if (Math.abs(y - 300) < 34 || Math.abs(x - 500) < 26) return [230, 220, 193];
  if ((x - 730) ** 2 / 15300 + (y - 120) ** 2 / 4700 < 1)
    return [152, 194, 203];
  return [202, 222, 193];
});
writeFileSync(dir + "park.png", plan);
const pages = [
  "0.81 0.88 0.76 rg 0 0 500 300 re f\n0.1 0.24 0.18 RG 2 w 50 150 m 450 150 l S 50 140 m 50 160 l S 450 140 m 450 160 l S",
  "0.65 0.8 0.9 rg 0 0 500 300 re f",
];
const pdfObjects = [
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>",
];
for (const [i, page] of pages.entries())
  pdfObjects.push(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 500 300] /Resources << >> /Contents ${4 + i * 2} 0 R >>`,
    `<< /Length ${page.length} >>\nstream\n${page}\nendstream`,
  );
let pdf = "%PDF-1.4\n";
const offsets = [0];
for (const [i, obj] of pdfObjects.entries()) {
  offsets.push(pdf.length);
  pdf += i + 1 + " 0 obj\n" + obj + "\nendobj\n";
}
const xref = pdf.length;
pdf +=
  "xref\n0 " +
  offsets.length +
  "\n0000000000 65535 f \n" +
  offsets
    .slice(1)
    .map((n) => String(n).padStart(10, "0") + " 00000 n \n")
    .join("") +
  "trailer\n<< /Size " +
  offsets.length +
  " /Root 1 0 R >>\nstartxref\n" +
  xref +
  "\n%%EOF\n";
writeFileSync(dir + "park.pdf", pdf);
const positions = new Float32Array([
  -2, 0, -1.5, 2, 0, -1.5, 0, 3, -1.5, -2, 0, 1.5, 2, 0, 1.5, 0, 3, 1.5,
]);
const uv = new Float32Array([0, 0, 1, 0, 0.5, 1, 0, 0, 1, 0, 0.5, 1]);
const triangles = new Uint16Array([
  0, 2, 1, 3, 4, 5, 0, 3, 5, 0, 5, 2, 1, 2, 5, 1, 5, 4, 0, 1, 4, 0, 4, 3,
]);
const texture = png(8, 8, (x) => (x < 4 ? [231, 162, 63] : [251, 208, 122]));
const arrays = [
  Buffer.from(positions.buffer),
  Buffer.from(uv.buffer),
  Buffer.from(triangles.buffer),
  texture,
];
let bytes = 0;
const bufferViews = arrays.map((a) => {
  const byteOffset = bytes;
  bytes += a.length;
  return { buffer: 0, byteOffset, byteLength: a.length };
});
const gltf = {
  asset: { version: "2.0", generator: "PopUpSpace examples" },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ mesh: 0 }],
  meshes: [
    {
      primitives: [
        { attributes: { POSITION: 0, TEXCOORD_0: 1 }, indices: 2, material: 0 },
      ],
    },
  ],
  materials: [
    {
      doubleSided: true,
      pbrMetallicRoughness: {
        baseColorTexture: { index: 0 },
        metallicFactor: 0,
        roughnessFactor: 1,
      },
    },
  ],
  textures: [{ source: 0 }],
  images: [{ mimeType: "image/png", bufferView: 3 }],
  buffers: [{ byteLength: bytes }],
  bufferViews,
  accessors: [
    {
      bufferView: 0,
      componentType: 5126,
      count: 6,
      type: "VEC3",
      min: [-2, 0, -1.5],
      max: [2, 3, 1.5],
    },
    { bufferView: 1, componentType: 5126, count: 6, type: "VEC2" },
    { bufferView: 2, componentType: 5123, count: 24, type: "SCALAR" },
  ],
};
function pack(type, b, pad) {
  const length = Math.ceil(b.length / 4) * 4;
  const chunk = Buffer.alloc(8 + length, pad);
  chunk.writeUInt32LE(length);
  chunk.write(type, 4, 4, "binary");
  b.copy(chunk, 8);
  return chunk;
}
const json = pack("JSON", Buffer.from(JSON.stringify(gltf)), 32),
  bin = pack("BIN\0", Buffer.concat(arrays), 0);
const header = Buffer.alloc(12);
header.write("glTF");
header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + json.length + bin.length, 8);
writeFileSync(dir + "canopy.glb", Buffer.concat([header, json, bin]));
