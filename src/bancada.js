// Bancada: o carro sozinho numa página vazia, para conferir peças, materiais e movimento antes de montar as cenas.
// ?v=frente escolhe a vista · ?asas abre as asas · ?cores pinta cada peça de uma cor
import * as THREE from 'three';
import { Stage } from './stage.js';
import { applyLook } from './looks.js';
import { loadCar } from './car.js';

const $ = (s) => document.querySelector(s), q = new URLSearchParams(location.search), canvas = $('#gl'), mix = (a, b, k) => a + (b - a) * k;
const stage = new Stage(canvas), rig = stage.rig, VISTAS = { 'três quartos': [146, 12], frente: [180, 3], lado: [90, 2.5], costas: [24, 12], cima: [90, 89.4], cabine: [0, 17] };
const alvo = { az: 146, el: 12, dist: 14, tx: 0, ty: 0.5, tz: 0, fov: 16, oy: 0 }, est = { asas: 0, asasA: 0, vel: 0, velA: 0, ang: 0 }, P = new THREE.Vector3(), caixa = new THREE.Box3(new THREE.Vector3(-0.96, 0, -2.68), new THREE.Vector3(0.96, 1.2, 2.68));
let zoom = 1, ajuste = 14;
// afasta a câmera até o carro caber inteiro no espaço livre entre o título e os botões, em qualquer proporção de tela
function cabe() { const v = { ...rig }, h = innerHeight, topo = 56, base = ($('#vistas').offsetHeight || 44) + 28, livre = (h - topo - base) / h; alvo.oy = (topo - base) / h; Object.assign(rig, alvo, { lock: 0, ox: 0, oy: 0 }); let lo = 3, hi = 90; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; rig.dist = m; stage.place(); let ok = true; for (let j = 0; j < 8 && ok; j++) { P.set(j & 1 ? caixa.max.x : caixa.min.x, j & 2 ? caixa.max.y : caixa.min.y, j & 4 ? caixa.max.z : caixa.min.z).project(stage.camera); ok = Math.abs(P.x) < 0.88 && Math.abs(P.y) < livre * 0.96; } if (ok) hi = m; else lo = m; } Object.assign(rig, v); return hi; }
// na tela em pé, a vista de cima mostra o carro em pé
function ver(nome, ja) {
  [alvo.az, alvo.el] = VISTAS[nome]; if (nome === 'cima' && innerWidth < innerHeight) alvo.az = 0; Object.assign(alvo, nome === 'cabine' ? { ty: 0.69, tz: -0.42, fov: 58 } : { ty: 0.5, tz: 0, fov: 16 }); zoom = 1; ajuste = nome === 'cabine' ? 0.56 : cabe(); alvo.dist = ajuste; if (nome === 'cabine') alvo.oy = 0; document.body.dataset.v = nome; if (ja) Object.assign(rig, alvo);
  document.querySelectorAll('#vistas [data-v]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === nome));
}
const botao = (html, fn, data = {}) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = html; Object.assign(b.dataset, data); b.onclick = () => fn(b); $('#vistas').append(b); return b; }, liga = (nome, fn) => botao(nome, (b) => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); fn(on); });
const resize = () => { stage.resize(innerWidth, innerHeight); if (stage.ready && document.body.dataset.v !== 'cabine') { ajuste = cabe(); alvo.dist = ajuste * zoom; } };
addEventListener('resize', resize);

loadCar().then((car) => {
  stage.scene.add(car.root); Object.assign(rig, { fov: 16, lock: 0, ox: 0, oy: 0 }); applyLook('light', 'light', 0, stage, { x: 0, y: 0 }); stage.ambient.render(stage.renderer); stage.ready = true; resize();
  let tris = 0; car.pecas.forEach((m) => (tris += (m.geometry.index.count / 3) * (m.name.startsWith('roda') ? 2 : 1))); $('#info').textContent = `${tris.toLocaleString('pt-BR')} triângulos na tela`;
  Object.keys(VISTAS).forEach((v) => botao(v[0].toUpperCase() + v.slice(1), () => ver(v), { v }));
  const asas = liga('Abrir asas', (on) => (est.asasA = +on)); liga('Girar rodas', (on) => (est.velA = on ? 9 : 0));
  const cores = liga('Peças por cor', (on) => car.root.traverse((m) => { if (!m.isMesh) return; m.userData.orig ||= m.material; const h = car.pecas.findIndex((p) => p.name === m.name); m.material = on ? (m.userData.cor ||= new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL((h * 0.618) % 1, 0.6, 0.5), side: THREE.DoubleSide })) : m.userData.orig; }));
  if (q.has('asas')) { asas.click(); est.asas = 1; } if (q.has('cores')) cores.click(); ver(VISTAS[q.get('v')] ? q.get('v') : 'três quartos', true);

  let px = 0, py = 0, pega = null; const dedos = new Map(); let abertura = 0;
  canvas.onpointerdown = (e) => { canvas.setPointerCapture(e.pointerId); dedos.set(e.pointerId, e); pega = e.pointerId; px = e.clientX; py = e.clientY; };
  canvas.onpointermove = (e) => { if (!dedos.has(e.pointerId)) return; dedos.set(e.pointerId, e); if (dedos.size === 2) { const [a, b] = [...dedos.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (abertura) zoom = Math.min(1.6, Math.max(0.2, (zoom * abertura) / d)); abertura = d; alvo.dist = ajuste * zoom; return; } if (e.pointerId !== pega) return; alvo.az -= (e.clientX - px) * 0.32; alvo.el = Math.min(89.4, Math.max(0.5, alvo.el + (e.clientY - py) * 0.22)); px = e.clientX; py = e.clientY; document.querySelectorAll('#vistas [data-v]').forEach((b) => b.setAttribute('aria-pressed', false)); };
  canvas.onpointerup = canvas.onpointercancel = (e) => { dedos.delete(e.pointerId); abertura = 0; };
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom = Math.min(1.6, Math.max(0.2, zoom * Math.exp(e.deltaY * 0.0011))); alvo.dist = ajuste * zoom; }, { passive: false });
  let antes = performance.now(); const quadro = (t) => { const dt = Math.min(0.05, (t - antes) / 1000); antes = t; const k = 1 - Math.exp(-7 * dt); for (const n in alvo) rig[n] = mix(rig[n], alvo[n], k); est.asas = mix(est.asas, est.asasA, 1 - Math.exp(-6 * dt)); est.vel = mix(est.vel, est.velA, 1 - Math.exp(-2 * dt)); est.ang += est.vel * dt; car.asas(est.asas); car.gira(est.ang); stage.render(); requestAnimationFrame(quadro); }; requestAnimationFrame(quadro);
  window.bancada = { stage, car, rig, alvo, est, ver, THREE }; document.body.dataset.pronto = '';
}).catch((e) => { console.error(e); $('#info').textContent = ''; const a = $('#aviso'); a.hidden = false; a.textContent = 'Não consegui abrir o carro. O modelo não vai no repositório: baixe pelo link do README e rode "npm run preparar".'; });
