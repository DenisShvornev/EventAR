import * as T from "three";
const material = (color) =>
  new T.MeshStandardMaterial({ color, roughness: 0.9, side: T.DoubleSide });
function part(geometry, color, x, y, z) {
  const mesh = new T.Mesh(geometry, material(color));
  mesh.position.set(x, y, z);
  return mesh;
}
export function builtins() {
  const stage = new T.Group();
  stage.add(part(new T.BoxGeometry(1, 1, 1), 0x52667b, 0, 0.5, 0));
  stage.add(part(new T.PlaneGeometry(0.65, 0.19), 0xf5c15f, 0, 0.65, -0.501));
  const marquee = new T.Group();
  for (const x of [-0.46, 0.46])
    for (const z of [-0.46, 0.46])
      marquee.add(
        part(new T.BoxGeometry(0.055, 0.7, 0.055), 0x515957, x, 0.35, z),
      );
  const roof = new T.ConeGeometry(Math.SQRT1_2, 0.33, 4);
  roof.rotateY(Math.PI / 4);
  marquee.add(part(roof, 0xe4b45c, 0, 0.835, 0));
  const tent = new T.Group();
  const profile = new T.Shape();
  profile.moveTo(-0.5, 0);
  profile.lineTo(0, 1);
  profile.lineTo(0.5, 0);
  profile.closePath();
  const shell = new T.ExtrudeGeometry(profile, {
    depth: 1,
    bevelEnabled: false,
  });
  tent.add(part(shell, 0x569b79, 0, 0, -0.5));
  return new Map([
    ["stage", { unit: stage, size: [10, 2, 6] }],
    ["marquee", { unit: marquee, size: [6, 3.5, 6] }],
    ["tent", { unit: tent, size: [3, 2, 4] }],
  ]);
}
