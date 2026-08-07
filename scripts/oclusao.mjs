// Um pedaço do cálculo de sombra de contato, em paralelo: lança raios de cada vértice e mede quanto do entorno está tapado.
import { workerData, parentPort } from 'node:worker_threads';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const { cena, tarefas, SOMBRA, w, nw } = workerData, RAIOS = 56, LONGE = 0.8;
const bvh = Object.fromEntries(Object.entries(cena).map(([k, { pos, idx }]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return [k, new MeshBVH(g)]; }));
const ray = new THREE.Ray(), n = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3(), d = new THREE.Vector3(), c = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
const perto = (B, longe) => B.raycastFirst(ray, THREE.DoubleSide, 0, longe)?.distance ?? Infinity;
const semente = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
const direcao = (i, k, N) => { const u = (k + 0.5) / N, a = k * 2.39996323 + semente(i) * 6.2832, r = Math.sqrt(u); return d.copy(n).multiplyScalar(Math.sqrt(1 - u)).addScaledVector(t, r * Math.cos(a)).addScaledVector(b, r * Math.sin(a)); };
const base = () => { t.crossVectors(Math.abs(n.y) < 0.95 ? Y : X, n).normalize(); b.crossVectors(n, t); };

const ao = {};
for (const { k, pos, nor, giro } of tarefas) {
  const total = pos.length / 3, out = (ao[k] = new Uint8Array(Math.ceil(total / nw)));
  for (let i = w; i < total; i += nw) {
    p.fromArray(pos, i * 3); n.fromArray(nor, i * 3).normalize(); let soma = 0;
    if (!giro) { base(); ray.origin.copy(p).addScaledVector(n, 0.0012); for (let r = 0; r < RAIOS; r++) { ray.direction.copy(direcao(i, r, RAIOS)); const h = perto(bvh.tudo, LONGE); let o = h < LONGE ? 1 - h / LONGE : 0; if (ray.direction.y < -0.02) { const g = -ray.origin.y / ray.direction.y; if (g > 0 && g < LONGE) o = Math.max(o, (1 - g / LONGE) * 0.5); } soma += o; } }
    else { // roda: ela gira, então a sombra do resto do carro é a média de uma volta inteira
      base(); c.fromArray(giro.centro); const N0 = n.clone(), P0 = p.clone().sub(c);
      for (let r = 0; r < RAIOS; r++) { n.copy(N0); p.copy(P0).add(c); base(); ray.origin.copy(p).addScaledVector(n, 0.0012); ray.direction.copy(direcao(i, r, RAIOS)); const h1 = perto(bvh[giro.alvo], LONGE); const a = semente(i * 7 + r) * 6.2832; q.copy(P0).applyAxisAngle(X, a).add(c); ray.direction.applyAxisAngle(X, a); n.applyAxisAngle(X, a); ray.origin.copy(q).addScaledVector(n, 0.0012); const h = Math.min(h1, perto(bvh.semRodas, LONGE)); let o = h < LONGE ? 1 - h / LONGE : 0; if (ray.direction.y < -0.02) { const g = -ray.origin.y / ray.direction.y; if (g > 0 && g < LONGE) o = Math.max(o, (1 - g / LONGE) * 0.5); } soma += o; }
    }
    out[(i / nw) | 0] = Math.round(255 * Math.max(0, 1 - soma / RAIOS));
  }
}
// sombra no chão: quanto do céu cada ponto do piso deixa de ver
const { w: W, h: H, larg, comp } = SOMBRA, chao = new Uint8Array(Math.ceil((W * H) / nw)); n.set(0, 1, 0); base();
for (let i = w; i < W * H; i += nw) { ray.origin.set((((i % W) + 0.5) / W - 0.5) * larg, 0.002, ((((i / W) | 0) + 0.5) / H - 0.5) * comp); let s = 0; for (let r = 0; r < 128; r++) { ray.direction.copy(direcao(i, r, 128)); const h = perto(bvh.tudo, 3); if (h < 3) s += 1 - (h / 3) ** 2; } chao[(i / nw) | 0] = Math.round((255 * s) / 128); }
parentPort.postMessage({ ao, chao });
