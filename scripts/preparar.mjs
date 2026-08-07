// Prepara o carro para a web: separa o que se mexe, tira os patrocinadores, troca texturas por cor e sombra
// gravadas na malha e comprime. Entra modelo-original/r26-original.glb, sai assets/model/r26.glb.
// uso: npm run preparar
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { Worker } from 'node:worker_threads';
import { cpus } from 'node:os';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { deserialize, serialize } from 'node:v8';
import sharp from 'sharp';

const ENTRA = 'modelo-original/r26-original.glb', SAI = 'assets/model/r26.glb';
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const src = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(ENTRA);

// o bico passa a olhar para -z, como na Ferrari, com o carro centrado e os pneus no chão
const CHAO = 0.035, MEIO = 0.1505, mundo = (x, y, z) => [-x, y + CHAO, -z + MEIO];

// ------------------------------------------------------------ pedaços soltos
const pedacos = {}, texturas = {};
for (const node of src.getRoot().listNodes()) {
  const mesh = node.getMesh(); if (!mesh) continue; const m = node.getWorldMatrix();
  const nm = [m[5] * m[10] - m[6] * m[9], m[6] * m[8] - m[4] * m[10], m[4] * m[9] - m[5] * m[8], m[2] * m[9] - m[1] * m[10], m[0] * m[10] - m[2] * m[8], m[1] * m[8] - m[0] * m[9], m[1] * m[6] - m[2] * m[5], m[2] * m[4] - m[0] * m[6], m[0] * m[5] - m[1] * m[4]];
  for (const prim of mesh.listPrimitives()) {
    const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), T = prim.getAttribute('TEXCOORD_0'), idx = prim.getIndices().getArray(), n = P.getCount(), t = [], pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), org = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      P.getElement(i, t); let [x, y, z] = t; const w = [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; org.set(w, i * 3); pos.set(mundo(...w), i * 3);
      N.getElement(i, t); [x, y, z] = t; const k = [nm[0] * x + nm[3] * y + nm[6] * z, nm[1] * x + nm[4] * y + nm[7] * z, nm[2] * x + nm[5] * y + nm[8] * z], l = Math.hypot(...k) || 1; nor.set([-k[0] / l, k[1] / l, -k[2] / l], i * 3); T.getElement(i, t); uv.set([t[0], t[1]], i * 2);
    }
    const visto = new Map(), id = new Int32Array(n); for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((j) => Math.round(org[i * 3 + j] * 1e5)).join(); if (!visto.has(k)) visto.set(k, visto.size); id[i] = visto.get(k); }
    const pai = Int32Array.from({ length: visto.size }, (_, i) => i), raiz = (a) => { while (pai[a] !== a) a = pai[a] = pai[pai[a]]; return a; };
    for (let i = 0; i < idx.length; i += 3) { const a = raiz(id[idx[i]]); pai[raiz(id[idx[i + 1]])] = a; pai[raiz(id[idx[i + 2]])] = a; }
    const g = new Map(); for (let i = 0; i < idx.length; i += 3) { const k = raiz(id[idx[i]]); if (!g.has(k)) g.set(k, []); g.get(k).push(idx[i], idx[i + 1], idx[i + 2]); }
    const mat = prim.getMaterial(), nome = mat.getName().replace(/\.\d+$/, ''), chave = pedacos[nome + ':0'] ? nome + '2' : nome; if (mat.getBaseColorTexture()) texturas[chave] = mat.getBaseColorTexture().getImage();
    [...g.values()].sort((a, b) => b.length - a.length).forEach((I, k) => { const c = [0, 0, 0]; I.forEach((v) => { for (let j = 0; j < 3; j++) c[j] += org[v * 3 + j] / I.length; }); pedacos[`${chave}:${k}`] = { mat: chave, idx: I, pos, nor, uv, c }; });
  }
}

// ------------------------------------------------------------ cor de cada face, lida da textura
const bruto = {}; await Promise.all(Object.entries(texturas).map(async ([k, img]) => { const { data, info } = await sharp(img).resize(1024, 1024, { fit: 'inside', withoutEnlargement: true }).removeAlpha().raw().toBuffer({ resolveWithObject: true }); bruto[k] = { d: data, w: info.width, h: info.height }; }));
const lin = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), sr = (c) => Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));
const le = (k, u, v) => { const t = bruto[k], f = (x) => x - Math.floor(x), i = (Math.min(t.h - 1, (f(v) * t.h) | 0) * t.w + Math.min(t.w - 1, (f(u) * t.w) | 0)) * 3; return [t.d[i], t.d[i + 1], t.d[i + 2]]; };

// a pintura é uma paleta chapada: cada face cai em titânio, preto ou vermelho
const vermelho = [0, 0, 0, 0], titanio = [0, 0, 0, 0];
function tinta(p, i) {
  const a = p.idx[i], b = p.idx[i + 1], c = p.idx[i + 2], u = (p.uv[a * 2] + p.uv[b * 2] + p.uv[c * 2]) / 3, v = (p.uv[a * 2 + 1] + p.uv[b * 2 + 1] + p.uv[c * 2 + 1]) / 3, [r, g, bl] = le('sauber_paint', u, v), soma = (o) => { o[0] += r; o[1] += g; o[2] += bl; o[3]++; };
  const fu = u - Math.floor(u), fv = v - Math.floor(v); if (fu > 0.255 || fv > 0.505) return 'preto'; // etiqueta da FIA no cockpit e alvos de medição na asa traseira: somem no preto em volta
  if (r > 180 && g < 120) { soma(vermelho); return 'vermelho'; } if (Math.max(r, g, bl) < 60) return 'preto'; if (r > g + 8 && r < 190) return 'bronze'; soma(titanio); return 'titanio';
}

// ------------------------------------------------------------ quem vai para onde
const num = (nome) => +nome.split(':')[1], um = (lista, nome) => lista.includes(nome);
const FLAP_T = ['sauber_paint:3', 'sauber_paint:8', 'sauber_carbon1:11', 'sauber_carbon1:31', 'sauber_carbon1:32', 'sauber_detail:8', 'sauber_detail:9', 'sauber_detail:11', 'sauber_detail:12', 'sauber_decals:1', 'sauber_decals:2'];
const FLAP_F = ['sauber_paint:15', 'sauber_paint:16', 'sauber_carbon1:35', 'sauber_carbon1:36', 'sauber_carbon1:39', 'sauber_carbon1:40', ...[18, 19, 20, 21, 23, 24, 27, 28, 30, 31].map((i) => 'sauber_detail:' + i)];
const ANEIS = ['sauber_decals:0', 'sauber_decals:1', 'sauber_decals:2', 'sauber_decals:16', 'sauber_decals:17'];
const SIMPLES = { sauber_carbon1: 'carbono', sauber_carbon3: 'carbono', sauber_detail: 'peca', generics: 'peca', sauber_wheel_hub: 'aro', discs: 'disco', tread_medium: 'pneu', sidewall: 'pneu', sauber_mirror_right: 'espelho', sauber_mirror_left: 'espelho', glass: 'vidro', rear_light_2: 'luz', gp21_cinture: 'cinto', chrome: 'metal', black_s: 'preto', driver_color: 'preto', audi_steeringwheel: 'volante', sw_decals: 'botoes', generic_lcd: 'tela', vehicle_revs_type2: 'giros', chrome_ao: 'metal', CLEARLED: 'leds', indicator_lights: 'leds', indicator_lights2: 'leds', whitelight: 'leds', kers_red: 'leds', kers_yellow: 'leds', kers_green: 'leds' };
const COM_UV = new Set(['aneis', 'numero', 'volante', 'botoes', 'tela', 'giros', 'luz']), COM_COR = new Set(['peca', 'aro']);

function grupo(nome, p) {
  const [x, y, z] = p.c, roda = ['sauber_wheel_hub', 'discs', 'tread_medium', 'sidewall'].includes(p.mat) && Math.abs(x) > 0.5;
  if (roda) return x < 0 ? null : z > 0 ? 'rodaF' : 'rodaT'; // a outra roda de cada eixo é a mesma, espelhada
  if (um(FLAP_T, nome)) return 'flapT'; if (um(FLAP_F, nome)) return x > 0 ? 'flapE' : 'flapD';
  if (Math.abs(x) < 0.15 && z > 0.46 && z < 0.63 && y > 0.5 && y < 0.7 && !/paint|carbon1|detail|generics|sauber_decals|glass/.test(p.mat)) return 'volante';
  return 'corpo';
}

const malhas = {}; // 'grupo-material' -> vértices únicos
const alfa = async (img, [x0, y0, x1, y1], w, out) => { const { width: W, height: H } = await sharp(img).metadata(), r = { left: Math.floor(x0 * W), top: Math.floor(y0 * H), width: Math.ceil((x1 - x0) * W), height: Math.ceil((y1 - y0) * H) }; await sharp(await sharp(img).extractChannel(3).extract(r).png().toBuffer()).resize(w).webp({ quality: 88 }).toFile(out); };
// onde as argolas grandes (0) e as pequenas (1) estão no atlas de adesivos: acha pela opacidade
async function caixa(img, [x0, y0, x1, y1]) { const { data, info } = await sharp(img).extractChannel(3).raw().toBuffer({ resolveWithObject: true }), W = info.width, H = info.height, b = [1, 1, 0, 0]; for (let y = (y0 * H) | 0; y < y1 * H; y++) for (let x = (x0 * W) | 0; x < x1 * W; x++) if (data[y * W + x] > 40) { b[0] = Math.min(b[0], x / W); b[1] = Math.min(b[1], y / H); b[2] = Math.max(b[2], (x + 1) / W); b[3] = Math.max(b[3], (y + 1) / H); } return b; }
const folga = ([a, b, c, d], k = 0.02) => { const f = (c - a) * k; return [a - f, b - f, c + f, d + f]; };
const G = folga(await caixa(texturas.sauber_decals, [0.07, 0.785, 0.5, 0.95])), Q = folga(await caixa(texturas.sauber_decals, [0.6, 0.015, 0.735, 0.075])), N27 = folga(await caixa(texturas.sauber_number_27, [0.1, 0.4, 0.95, 0.9]));

function por(chave, p, i, uvDe) {
  const M = (malhas[chave] ||= { mapa: new Map(), pos: [], nor: [], uv: [], cor: [], peso: [], idx: [] }), mat = chave.split('-')[1];
  for (let k = 0; k < 3; k++) {
    const v = p.idx[i + k], u = uvDe ? uvDe(p.uv[v * 2], p.uv[v * 2 + 1]) : null, id = [0, 1, 2].map((j) => p.pos[v * 3 + j].toFixed(5) + '/' + p.nor[v * 3 + j].toFixed(2)).join() + (u ? u.map((q) => q.toFixed(4)).join() : '');
    let n = M.mapa.get(id); if (n === undefined) { n = M.pos.length / 3; M.mapa.set(id, n); for (let j = 0; j < 3; j++) { M.pos.push(p.pos[v * 3 + j]); M.nor.push(p.nor[v * 3 + j]); M.cor.push(0); } if (u) M.uv.push(...u); M.peso.push(0); }
    M.idx.push(n);
    if (COM_COR.has(mat)) for (const f of [0.15, 0.4]) { const mu = (p.uv[p.idx[i] * 2] + p.uv[p.idx[i + 1] * 2] + p.uv[p.idx[i + 2] * 2]) / 3, mv = (p.uv[p.idx[i] * 2 + 1] + p.uv[p.idx[i + 1] * 2 + 1] + p.uv[p.idx[i + 2] * 2 + 1]) / 3; le(p.mat, p.uv[v * 2] + (mu - p.uv[v * 2]) * f, p.uv[v * 2 + 1] + (mv - p.uv[v * 2 + 1]) * f).forEach((c, j) => (M.cor[n * 3 + j] += lin(c))); M.peso[n]++; }
  }
}
for (const [nome, p] of Object.entries(pedacos)) {
  if (p.mat === 'sauber_number_27' && num(nome) !== 1) continue; if (p.mat === 'sauber_decals' && !um(ANEIS, nome)) continue; // patrocinadores, nomes e selos ficam de fora
  const g = grupo(nome, p); if (!g) continue;
  for (let i = 0; i < p.idx.length; i += 3) {
    if (p.mat === 'sauber_paint') por(`${g}-${tinta(p, i)}`, p, i);
    else if (p.mat === 'sauber_decals') { const c = num(nome) === 0 ? Q : G, f = (x) => x - Math.floor(x), mv = Math.floor(Math.min(p.uv[p.idx[i] * 2 + 1], p.uv[p.idx[i + 1] * 2 + 1], p.uv[p.idx[i + 2] * 2 + 1])); const uv = (u, v) => [(u - c[0]) / (c[2] - c[0]), (v - mv - c[1]) / (c[3] - c[1])]; const q = [0, 1, 2].map((k) => uv(p.uv[p.idx[i + k] * 2], p.uv[p.idx[i + k] * 2 + 1])); if (q.every((a) => a[0] < 0) || q.every((a) => a[0] > 1) || q.every((a) => a[1] < 0) || q.every((a) => a[1] > 1)) continue; por(`${g}-aneis`, p, i, uv); }
    else if (p.mat === 'sauber_number_27') por(`${g}-numero`, p, i, (u, v) => [(u - N27[0]) / (N27[2] - N27[0]), (v + 1 - N27[1]) / (N27[3] - N27[1])]);
    else { const m = SIMPLES[p.mat] || 'peca'; por(`${g}-${m}`, p, i, COM_UV.has(m) ? (u, v) => [u, v] : null); }
  }
}

// ------------------------------------------------------------ eixos do que se mexe
const V = { rodaF: mundo(0.78, 0.3205, 1.58), rodaT: mundo(0.735, 0.3175, -1.788) };
const extras = { rodaF: { centro: V.rodaF, cambagem: Math.atan2(0.0165, 0.322) }, rodaT: { centro: V.rodaT, cambagem: 0 }, flapT: { pivo: mundo(0, 0.925, -2.4), eixo: [1, 0, 0] } };
// o flap dianteiro é curvo: o eixo é a reta que melhor passa pela borda de ataque de cada lado
for (const [g, nome] of [['flapE', 'sauber_carbon1:39'], ['flapD', 'sauber_carbon1:40']]) {
  const achou = Object.entries(pedacos).filter(([n, p]) => (n === 'sauber_carbon1:39' || n === 'sauber_carbon1:40') && grupo(n, p) === g)[0]?.[1] || pedacos[nome], cx = new Map();
  for (const v of new Set(achou.idx)) { const x = achou.pos[v * 3], k = Math.round(x * 25); if (!cx.has(k) || achou.pos[v * 3 + 2] < cx.get(k)[2]) cx.set(k, [x, achou.pos[v * 3 + 1], achou.pos[v * 3 + 2]]); }
  const L = [...cx.values()], md = [0, 1, 2].map((j) => L.reduce((s, q) => s + q[j], 0) / L.length); let sxx = 0, sxy = 0, sxz = 0; L.forEach((q) => { const dx = q[0] - md[0]; sxx += dx * dx; sxy += dx * (q[1] - md[1]); sxz += dx * (q[2] - md[2]); }); const e = [1, sxy / sxx, sxz / sxx], l = Math.hypot(...e); extras[g] = { pivo: md, eixo: e.map((q) => q / l) };
}

// ------------------------------------------------------------ menos triângulos onde o olho não percebe
// parafusos claros e botões coloridos sujam a pintura: o vermelho fica, as outras cores viram cinza e o branco baixa
const sobria = ([r, g, b]) => { const l = 0.3 * r + 0.59 * g + 0.11 * b, k = r > 0.25 && r > g * 3 && r > b * 3 ? 0.9 : 0.12, t = l > 0.1 ? (0.1 + (l - 0.1) * 0.22) / l : 1; return [r, g, b].map((c) => sr((l + (c - l) * k) * (k > 0.5 ? 1 : t))); };
const ERRO = { titanio: 0.0004, vermelho: 0.0004, preto: 0.0005, carbono: 0.0007, peca: 0.0009, aro: 0.0006, pneu: 0.0004, volante: 0.0003, cinto: 0.002, metal: 0.002 }; let antes = 0, depois = 0;
for (const [k, M] of Object.entries(malhas)) {
  const mat = k.split('-')[1]; antes += M.idx.length / 3; let I = new Uint32Array(M.idx); const n = M.pos.length / 3;
  if (ERRO[mat]) { const at = new Float32Array(n * 6); for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) { at[i * 6 + j] = M.nor[i * 3 + j]; at[i * 6 + 3 + j] = M.peso[i] ? M.cor[i * 3 + j] / M.peso[i] : 0; } } [I] = MeshoptSimplifier.simplifyWithAttributes(I, new Float32Array(M.pos), 3, at, 6, [0.012, 0.012, 0.012, 0.006, 0.006, 0.006], null, 0, ERRO[mat], ['ErrorAbsolute']); }
  const novo = new Map(), pos = [], nor = [], uv = [], cor = []; M.idx = Array.from(I, (v) => { if (!novo.has(v)) { novo.set(v, novo.size); pos.push(...M.pos.slice(v * 3, v * 3 + 3)); nor.push(...M.nor.slice(v * 3, v * 3 + 3)); if (M.uv.length) uv.push(...M.uv.slice(v * 2, v * 2 + 2)); if (COM_COR.has(mat)) cor.push(...sobria(M.cor.slice(v * 3, v * 3 + 3).map((c) => c / Math.max(1, M.peso[v])))); } return novo.get(v); });
  Object.assign(M, { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), cor: new Uint8Array(cor) }); depois += M.idx.length / 3;
}

// ------------------------------------------------------------ sombra de contato: cada vértice olha em volta
const junta = (f) => { const P = [], I = []; for (const p of Object.values(pedacos)) { if (/decals|number|glass/.test(p.mat) || !f(p)) continue; const m = new Map(); for (const v of p.idx) { if (!m.has(v)) { m.set(v, P.length / 3); P.push(p.pos[v * 3], p.pos[v * 3 + 1], p.pos[v * 3 + 2]); } I.push(m.get(v)); } } return { pos: new Float32Array(P), idx: new Uint32Array(I) }; };
const ehRoda = (p) => ['sauber_wheel_hub', 'discs', 'tread_medium', 'sidewall'].includes(p.mat) && Math.abs(p.c[0]) > 0.5;
const cena = { tudo: junta(() => true), semRodas: junta((p) => !ehRoda(p)), rodaF: junta((p) => ehRoda(p) && p.c[0] > 0 && p.c[2] > 0), rodaT: junta((p) => ehRoda(p) && p.c[0] > 0 && p.c[2] < 0) };
const SOMBRA = { w: 176, h: 352, larg: 3.2, comp: 6.4 }, tarefas = Object.entries(malhas).map(([k, M]) => ({ k, pos: M.pos, nor: M.nor, giro: k.startsWith('roda') ? { alvo: k.split('-')[0], ...extras[k.split('-')[0]] } : null }));
// é a parte demorada: só refaz se a forma do carro ou o próprio cálculo mudar
const nw = Math.max(2, cpus().length - 2), h = createHash('sha1').update(readFileSync(new URL('./oclusao.mjs', import.meta.url))).update(JSON.stringify([SOMBRA, extras, nw])); [...Object.values(cena).flatMap((c) => [c.pos, c.idx]), ...tarefas.flatMap((t) => [t.pos, t.nor])].forEach((a) => h.update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)));
const cache = `node_modules/.cache/r26/${h.digest('hex')}.bin`; let partes;
if (existsSync(cache)) partes = deserialize(readFileSync(cache));
else { partes = await Promise.all(Array.from({ length: nw }, (_, w) => new Promise((ok, erro) => { const t = new Worker(new URL('./oclusao.mjs', import.meta.url), { workerData: { cena, tarefas, SOMBRA, w, nw } }); t.once('message', ok); t.once('error', erro); }))); mkdirSync('node_modules/.cache/r26', { recursive: true }); writeFileSync(cache, serialize(partes)); }
for (const [k, M] of Object.entries(malhas)) { M.ao = new Uint8Array(M.pos.length / 3); for (let i = 0; i < M.ao.length; i++) M.ao[i] = partes[i % nw].ao[k][(i / nw) | 0]; }
const chao = Buffer.alloc(SOMBRA.w * SOMBRA.h); for (let i = 0; i < chao.length; i++) chao[i] = partes[i % nw].chao[(i / nw) | 0];
mkdirSync('assets/model', { recursive: true });
await sharp(chao, { raw: { width: SOMBRA.w, height: SOMBRA.h, channels: 1 } }).blur(0.8).resize(SOMBRA.w * 2, SOMBRA.h * 2, { kernel: 'cubic' }).webp({ quality: 82 }).toFile('assets/model/sombra.webp');

// ------------------------------------------------------------ monta e comprime
const out = new Document(), buf = out.createBuffer(), scene = out.createScene('r26'), acc = (t, a, norm = false) => out.createAccessor().setType(t).setArray(a).setNormalized(norm).setBuffer(buf); const nos = {};
for (const [k, M] of Object.entries(malhas)) {
  const [g, mat] = k.split('-'); nos[g] ||= (() => { const n = out.createNode(g).setExtras(extras[g] || {}); scene.addChild(n); return n; })();
  const prim = out.createPrimitive().setAttribute('POSITION', acc('VEC3', M.pos)).setAttribute('NORMAL', acc('VEC3', M.nor)).setAttribute('_AO', acc('SCALAR', M.ao, true)).setIndices(acc('SCALAR', new Uint32Array(M.idx)));
  if (M.uv.length) prim.setAttribute('TEXCOORD_0', acc('VEC2', M.uv)); if (M.cor.length) prim.setAttribute('COLOR_0', acc('VEC3', M.cor, true)); nos[g].addChild(out.createNode(k).setMesh(out.createMesh(k).addPrimitive(prim)));
}
await out.transform(meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 15, quantizeNormal: 8, quantizeTexcoord: 12 }));
await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }).write(SAI, out);

await alfa(texturas.sauber_decals, G, 768, 'assets/model/aneis.webp'); await alfa(texturas.sauber_number_27, N27, 384, 'assets/model/27.webp');
await sharp(texturas.audi_steeringwheel).resize(1024).webp({ quality: 74 }).toFile('assets/model/volante.webp');
// o botão de rádio traz a letra de um patrocinador: vira um R comum
await sharp(await sharp(texturas.sw_decals).composite([{ input: Buffer.from('<svg width="206" height="206"><circle cx="103" cy="103" r="101" fill="#e8e8e8"/><text x="103" y="152" text-anchor="middle" font-family="Helvetica" font-weight="700" font-size="138" fill="#111">R</text></svg>'), left: 523, top: 22 }]).png().toBuffer()).resize(1024).webp({ quality: 78, alphaQuality: 85 }).toFile('assets/model/botoes.webp');
await sharp(texturas.rear_light_2).resize(256).webp({ quality: 76 }).toFile('assets/model/luz.webp');

const hex = ([r, g, b, n]) => '#' + [r, g, b].map((c) => Math.round(c / n).toString(16).padStart(2, '0')).join('');
console.log(`triângulos ${Math.round(antes).toLocaleString('pt-BR')} -> ${Math.round(depois).toLocaleString('pt-BR')} (as rodas do outro lado são espelhadas)`); console.log('cores do carro: vermelho', hex(vermelho), '· titânio', hex(titanio)); console.log(Object.entries(malhas).map(([k, M]) => `${k}:${M.idx.length / 3}`).join('  '));
for (const f of ['r26.glb', 'sombra.webp', 'aneis.webp', '27.webp', 'volante.webp', 'botoes.webp', 'luz.webp']) console.log(f.padEnd(14), (statSync('assets/model/' + f).size / 1024).toFixed(0) + ' KB'); console.log(JSON.stringify(extras));
