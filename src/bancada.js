// Bancada: o carro sozinho numa página vazia, para conferir peças, materiais e movimento antes de montar as cenas.
// ?m=arquivo.glb troca o modelo · ?v=frente escolhe a vista · ?so=nome isola uma peça · ?pecas abre a lista
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const $ = (s) => document.querySelector(s), q = new URLSearchParams(location.search);
const canvas = $('#gl'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.toneMapping = THREE.NeutralToneMapping; renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene(); scene.background = new THREE.Color('#d9d6d1');
const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture;
const camera = new THREE.PerspectiveCamera(24, 1, 0.05, 100), orbit = new OrbitControls(camera, canvas); orbit.enableDamping = true;

const VISTAS = { 'três quartos': [38, 14], frente: [0, 4], lado: [90, 3], costas: [180, 6], cima: [0, 89.5], baixo: [0, -89.5] };
const caixa = new THREE.Box3(), C = new THREE.Vector3(), P = new THREE.Vector3();
// afasta a câmera até a caixa do carro caber inteira na tela, em qualquer proporção
function ver(nome) {
  const [az, el] = VISTAS[nome].map((d) => (d * Math.PI) / 180), dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); orbit.target.copy(C);
  const cabe = (d) => { camera.position.copy(C).addScaledVector(dir, d); camera.lookAt(C); camera.updateMatrixWorld(); for (let i = 0; i < 8; i++) { P.set(i & 1 ? caixa.max.x : caixa.min.x, i & 2 ? caixa.max.y : caixa.min.y, i & 4 ? caixa.max.z : caixa.min.z).project(camera); if (P.z > 1 || Math.abs(P.x) > 0.9 || Math.abs(P.y) > 0.78) return false; } return true; };
  let lo = 0.5, hi = 90; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (cabe(m)) hi = m; else lo = m; } cabe(hi); orbit.update();
  document.querySelectorAll('#vistas [data-v]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === nome));
}
const botao = (pai, html, fn, data = {}) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = html; Object.assign(b.dataset, data); b.onclick = () => fn(b); pai.append(b); return b; };

function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const arquivo = q.get('m') || 'assets/model/r26.glb';
new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(arquivo).then(({ scene: carro }) => {
  scene.add(carro); caixa.setFromObject(carro); const s = caixa.getSize(new THREE.Vector3()); caixa.getCenter(C);
  const pecas = []; let tris = 0;
  carro.traverse((o) => { if (!o.isMesh) return; const n = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; tris += n; pecas.push({ o, n, nome: o.name || o.material.name || '?' }); });
  $('#info').textContent = `${Math.round(tris).toLocaleString('pt-BR')} triângulos, ${pecas.length} peças, ${s.x.toFixed(2)} × ${s.y.toFixed(2)} × ${s.z.toFixed(2)} m`;
  let so = null; const isolar = (nome) => { so = so === nome ? null : nome; pecas.forEach((p) => (p.o.visible = !so || p.nome === so)); document.querySelectorAll('#lista button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.p === so)); };
  pecas.sort((a, b) => b.n - a.n).forEach((p) => { const b = botao($('#lista'), '', () => isolar(p.nome), { p: p.nome }); const nome = document.createElement('span'), n = document.createElement('i'); nome.textContent = p.nome; n.textContent = Math.round(p.n).toLocaleString('pt-BR'); b.append(nome, n); });
  Object.keys(VISTAS).forEach((v) => botao($('#vistas'), v[0].toUpperCase() + v.slice(1), () => ver(v), { v }));
  // cada peça de uma cor: mostra o que vem junto e o que vem separado
  let mapa = false; const cores = new Map(); const separar = (b) => { mapa = !mapa; b.setAttribute('aria-pressed', mapa); pecas.forEach((p, i) => { if (!cores.has(p.o)) cores.set(p.o, [p.o.material, new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL((i * 0.618) % 1, 0.62, 0.52), roughness: 0.6, side: THREE.DoubleSide })]); p.o.material = cores.get(p.o)[+mapa]; }); };
  const bs = botao($('#vistas'), 'Peças por cor', separar); if (q.has('cores')) separar(bs);
  const bl = botao($('#vistas'), 'Lista', (b) => b.setAttribute('aria-pressed', $('#lista').classList.toggle('on'))); if (q.has('pecas')) bl.click();
  if (q.get('so')) isolar(q.get('so'));
  ver(VISTAS[q.get('v')] ? q.get('v') : 'três quartos'); window.bancada = { scene, carro, pecas, ver, isolar, camera, orbit, C };
  renderer.setAnimationLoop(() => { orbit.update(); renderer.render(scene, camera); }); document.body.dataset.pronto = '';
}).catch((e) => { console.error(e); $('#info').textContent = ''; const a = $('#aviso'); a.hidden = false; a.textContent = `Não consegui abrir ${arquivo}. O modelo não vai no repositório: veja o README.`; });
