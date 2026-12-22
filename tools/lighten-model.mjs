// Lighter copies of the leafy island models: joins vertices by position, simplifies each to a share of its triangles, and writes it flat shaded.
// Needs @gltf-transform/core, /extensions and /functions and meshoptimizer, which are not project dependencies: install them in a scratch folder.
// Usage: node lighten-model.mjs in.glb out.glb <share of triangles to keep> [error]
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { weld, prune } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const [src, out, ratioS, errS] = process.argv.slice(2), ratio = +ratioS, err = +(errS ?? 0.08);
const doc = await io.read(src);
await doc.transform(weld());
let before = 0, after = 0;
for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
  const idx = prim.getIndices().getArray(), pos = prim.getAttribute("POSITION"), col = prim.getAttribute("COLOR_0"), n = pos.getCount();
  const key = new Map(), rep = new Uint32Array(n), P = [], C = [], p = [0, 0, 0], c = [0, 0, 0, 0];
  for (let i = 0; i < n; i++) {
    pos.getElement(i, p);
    const k = p.map((v) => Math.round(v * 4000)).join(",");
    if (!key.has(k)) { key.set(k, P.length / 3); P.push(...p); if (col) { col.getElement(i, c); C.push(c[0], c[1], c[2]); } }
    rep[i] = key.get(k);
  }
  const ind = Uint32Array.from(idx, (i) => rep[i]);
  before += ind.length / 3;
  const target = Math.max(12, Math.floor((ind.length / 3) * ratio) * 3);
  const [res] = MeshoptSimplifier.simplify(ind, new Float32Array(P), 3, target, err);
  after += res.length / 3;
  const np = new Float32Array(res.length * 3), nn = new Float32Array(res.length * 3), nc = new Float32Array(res.length * 3);
  for (let t = 0; t < res.length; t += 3) {
    const a = res[t] * 3, b = res[t + 1] * 3, d = res[t + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[a], vy = P[d + 1] - P[a + 1], vz = P[d + 2] - P[a + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    [a, b, d].forEach((s, j) => { const o = (t + j) * 3; np.set([P[s], P[s + 1], P[s + 2]], o); nn.set([nx, ny, nz], o); if (C.length) nc.set([C[s], C[s + 1], C[s + 2]], o); });
  }
  const buf = doc.getRoot().listBuffers()[0];
  prim.setIndices(null);
  prim.setAttribute("POSITION", doc.createAccessor().setType("VEC3").setArray(np).setBuffer(buf));
  prim.setAttribute("NORMAL", doc.createAccessor().setType("VEC3").setArray(nn).setBuffer(buf));
  if (C.length) prim.setAttribute("COLOR_0", doc.createAccessor().setType("VEC3").setArray(nc).setBuffer(buf));
}
for (const e of doc.getRoot().listExtensionsUsed()) if (e.extensionName === "EXT_meshopt_compression" || e.extensionName === "KHR_mesh_quantization") e.dispose();
await doc.transform(prune());
await io.write(out, doc);
console.log(src.split("/").pop(), before, "->", after);
