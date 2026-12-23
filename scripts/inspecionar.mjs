// Raio X do modelo no terminal: peças, materiais, texturas e pedaços soltos dentro de cada peça.
// uso: npm run inspecionar -- caminho/do/carro.glb [--soltas]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

const [file, ...flags] = process.argv.slice(2);
if (!file) { console.error('faltou o caminho do .glb'); process.exit(1); }
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(file), root = doc.getRoot();
const f = (a) => a.map((v) => v.toFixed(3).padStart(7)).join(' ');

const apply = (m, [x, y, z]) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
const box = () => ({ lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] });
const grow = (b, p) => { for (let i = 0; i < 3; i++) { b.lo[i] = Math.min(b.lo[i], p[i]); b.hi[i] = Math.max(b.hi[i], p[i]); } };

// junta os triângulos que dividem um vértice na mesma posição: cada grupo é um pedaço solto
export function islands(pos, idx) {
  const seen = new Map(), id = new Int32Array(pos.length); pos.forEach((p, i) => { const k = p.map((v) => Math.round(v * 1e5)).join(); if (!seen.has(k)) seen.set(k, seen.size); id[i] = seen.get(k); });
  const up = Int32Array.from({ length: seen.size }, (_, i) => i), find = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
  for (let i = 0; i < idx.length; i += 3) { const a = find(id[idx[i]]); up[find(id[idx[i + 1]])] = a; up[find(id[idx[i + 2]])] = a; }
  const out = new Map(); for (let i = 0; i < idx.length; i += 3) { const k = find(id[idx[i]]); let o = out.get(k); if (!o) out.set(k, (o = { tris: 0, ...box() })); o.tris++; for (let j = 0; j < 3; j++) grow(o, pos[idx[i + j]]); }
  return [...out.values()].sort((a, b) => b.tris - a.tris);
}

const all = box(); let total = 0; const rows = [];
for (const node of root.listNodes()) {
  const mesh = node.getMesh(); if (!mesh) continue; const m = node.getWorldMatrix();
  mesh.listPrimitives().forEach((prim, i) => {
    const P = prim.getAttribute('POSITION'), I = prim.getIndices(), pos = Array.from({ length: P.getCount() }, (_, k) => apply(m, P.getElement(k, [])));
    const idx = I ? Array.from(I.getArray()) : pos.map((_, k) => k), b = box(); idx.forEach((k) => grow(b, pos[k])); grow(all, b.lo); grow(all, b.hi); total += idx.length / 3;
    rows.push({ node: node.getName(), i, mat: prim.getMaterial()?.getName() || '-', tris: idx.length / 3, b, isl: islands(pos, idx), attrs: prim.listSemantics().join(',') });
  });
}
console.log(`\n${file}\n${total.toLocaleString('pt-BR')} triângulos · ${rows.length} peças · ${root.listMaterials().length} materiais · ${root.listTextures().length} texturas · ${root.listAnimations().length} animações`);
console.log(`caixa  min ${f(all.lo)}   max ${f(all.hi)}\n`);
for (const r of rows.sort((a, b) => b.tris - a.tris)) {
  console.log(`${String(r.tris).padStart(7)} tri  ${String(r.isl.length).padStart(4)} soltas  ${r.mat.padEnd(26)} ${r.node}#${r.i}  [${r.attrs}]\n${' '.repeat(26)}min ${f(r.b.lo)}   max ${f(r.b.hi)}`);
  if (flags.includes('--soltas')) r.isl.slice(0, 14).forEach((s) => console.log(`${' '.repeat(12)}${String(s.tris).padStart(6)} tri   min ${f(s.lo)}   max ${f(s.hi)}`));
}
console.log('\nmateriais');
for (const m of root.listMaterials()) {
  const t = { cor: m.getBaseColorTexture(), normal: m.getNormalTexture(), mr: m.getMetallicRoughnessTexture(), ao: m.getOcclusionTexture(), luz: m.getEmissiveTexture() };
  console.log(`  ${m.getName().padEnd(28)} ${m.getAlphaMode().padEnd(6)} cor ${m.getBaseColorFactor().map((v) => v.toFixed(2)).join(' ')}  metal ${m.getMetallicFactor().toFixed(2)}  asp ${m.getRoughnessFactor().toFixed(2)}  ${Object.entries(t).filter(([, v]) => v).map(([k, v]) => `${k}:${v.getName() || v.getURI() || '?'}(${(v.getSize() || []).join('x')})`).join('  ')}  ${m.listExtensions().map((e) => e.extensionName).join(',')}`);
}
