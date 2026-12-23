import * as THREE from 'three';
import { Stage } from './stage.js';
import { loadCar } from './car.js';
import { applyLook, LOOKS } from './looks.js';
import { Linha } from './linha.js';
import { progresso, larga, espera, quadro, respira } from './luzes.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], raiz = document.documentElement, corpo = document.body;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, expo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches, grosso = matchMedia('(pointer: coarse)').matches;

let palco, carro, vw, vh, ch, emPe = false, sujo = true;
const cena = { dist: 12, oy: 0, metro: 300, abre: reduzido ? 1 : 0, abrindo: 0 }, ptr = { x: 0, y: 0, ax: 0, ay: 0 };
const linha = new Linha({ el: $('#linha'), pega: $('#pega'), area: $('#meio'), reduzido });
const olhar = (n) => n + (emPe ? 'Cima' : '');
// os dois mundos: a mesma câmera, outra luz e outro material
const CLARO = { antes() { applyLook(olhar('claro'), olhar('claro'), 0, palco, ptr); carro.cru(0); } };
const ESCURO = { antes() { applyLook(olhar('escuro'), olhar('escuro'), 0, palco, ptr); carro.cru(1); palco.lights.line.pos.x = (linha.x - 0.5) * (vw / cena.metro); } };

// ---------------------------------------------------------------- medidas
const frases = $$('.frase').map((f) => [...f.children]); let letra = null;
// largura de cada pedaço a 100 px e a altura das maiúsculas, medidas uma vez
function medeLetra() { const r = document.createRange(), w = (b) => { r.selectNodeContents(b); return r.getBoundingClientRect().width; }, fs = parseFloat(getComputedStyle(frases[0][0]).fontSize), c = document.createElement('canvas').getContext('2d'); c.font = '800 100px Zalando'; const m = c.measureText('M'); letra = { meio: (w(frases[0][0]) / fs) * 100, a: (w(frases[0][1]) / fs) * 100, alta: m.actualBoundingBoxAscent, sobe: 0 }; const d = c.measureText('M'), cx = d.fontBoundingBoxAscent, cd = d.fontBoundingBoxDescent; letra.sobe = (letra.alta / 2 - (cx - cd) / 2) / 100; }
// pousa um pedaço pelo centro das maiúsculas
const pousa = (i, x, y, giro, fs) => frases.forEach((f) => { f[i].style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${giro}deg) translate(-50%,-50%) translateY(${(fs * letra.sobe).toFixed(2)}px)`; });

function mede() {
  vw = raiz.clientWidth; vh = $('#meio').offsetHeight || innerHeight; ch = Math.max(vh, $('#gl')?.offsetHeight ?? 0); emPe = vw / vh < 0.85; const m = parseFloat(getComputedStyle($('.marca')).left);
  raiz.classList.toggle('em-pe', emPe); linha.medidas(vw, vh, ch); palco?.resize(vw, ch, vh);
  const dito = Math.max(...$$('.frente.claro .dito').map((d) => d.offsetHeight)); let fs, topo, base;
  // em tela larga a alça fica na altura das legendas, abaixo da sombra: o rótulo some antes de encostar nelas
  linha.folga = emPe ? 0 : m + 16 + Math.max(...$$('.frente.claro .dito').map((d) => { const r = document.createRange(); r.selectNodeContents(d); return r.getBoundingClientRect().width; }));
  if (emPe) {
    // celular: carro visto de cima, em pé, e a frase em arco em volta dele: sobe pela esquerda, o A no topo, desce pela direita
    base = vh - 20 - dito - 58; const alto = 58, borda = 12, vao = 12, cap = (s) => (vw - 1.92 * s) / 2 - borda - vao;
    // o carro ocupa a altura toda; só cede se a coluna da frase ficar estreita demais
    let s = 0; for (let v = 40; v < 400; v += 1) { const c = clamp(cap(v), 0, vh * 0.16), t = alto + c + 12; if (cap(v) < Math.min(40, vw * 0.105) || base - t < 5.42 * v) break; s = v; fs = (c / letra.alta) * 100; topo = t; }
    fs = Math.min(fs, ((5.3 * s) / letra.meio) * 100); const c = (fs * letra.alta) / 100, meioY = (topo + base) / 2; cena.metro = s;
    raiz.style.setProperty('--fs', fs + 'px'); const col = borda + c / 2; pousa(0, col, meioY, -90, fs); pousa(1, vw / 2, alto + (topo - 12 - alto) / 2, 0, fs); pousa(2, vw - col, meioY, 90, fs);
    Object.assign(cena, { az: 0, el: 89.6, fov: 14, ty: 0.4, tz: 0, yc: meioY }); raiz.style.setProperty('--dito', vh - 20 - dito + 'px'); raiz.style.setProperty('--pega', base + 30 - vh / 2 + 'px');
  } else {
    const vao = 0.3; fs = ((vw - 2 * m) / (letra.meio * 2 + letra.a + vao * 200)) * 100; fs = Math.min(fs, vh * 0.3); const larg = (fs / 100) * (letra.meio * 2 + letra.a + vao * 200), cap = (fs * letra.alta) / 100;
    // o carro pousa embaixo e cresce até encostar na frase: a câmera do teto cobre só o pé do A
    const chao = vh * 0.85, y0 = Math.max(56, vh * 0.075), topoDo = (s) => { const d = vh / (2 * Math.tan((7 * Math.PI) / 180) * s), h = 1.15 * Math.cos(2.6 / 57.3) + 1.65 * Math.sin(2.6 / 57.3); return chao - h * s * (d / (d + 1.65)); };
    let s = (vw * 0.66) / 1.92; while (s > 60 && topoDo(s) - cap * 0.86 < y0) s *= 0.985; const y = topoDo(s) - cap * 0.86; cena.metro = s;
    raiz.style.setProperty('--fs', fs + 'px'); const w = (letra.meio * fs) / 100; pousa(0, vw / 2 - larg / 2 + w / 2, y + cap / 2, 0, fs); pousa(1, vw / 2, y + cap / 2, 0, fs); pousa(2, vw / 2 + larg / 2 - w / 2, y + cap / 2, 0, fs);
    Object.assign(cena, { az: 180, el: 2.6, fov: 14, ty: 0, tz: -1.5, yc: chao }); raiz.style.setProperty('--dito', vh - 26 - dito + 'px'); raiz.style.setProperty('--pega', vh / 2 - 26 - dito / 2 + 'px');
  }
  // a câmera se afasta até um metro ocupar `metro` pixels no plano do alvo, e o quadro sobe ou desce até o alvo pousar em `yc`
  raiz.style.setProperty('--metro', cena.metro + 'px'); pousaReserva();
  cena.dist = vh / (2 * Math.tan((cena.fov * Math.PI) / 360) * cena.metro); cena.oy = (cena.yc / vh) * 2 - 1; sujo = true;
}

// sem 3D: fotos do carro nos dois mundos, na mesma escala e no mesmo ponto do modelo. Em metros: meia largura e quanto sobra acima do ponto
const FOTO = { frente: [1.3, 1.3], cima: [1.15, 2.95] }; let fotos = null;
function pousaReserva() {
  if (!fotos) return; const v = emPe ? 'cima' : 'frente', [lado, sobe] = FOTO[v], k = cena.metro;
  fotos.forEach(([img, m]) => { const src = `assets/img/${v}-${m}.webp`; if (!img.src.endsWith(src)) img.src = src; Object.assign(img.style, { width: 2 * lado * k + 'px', left: vw / 2 - lado * k + 'px', top: cena.yc - sobe * k + 'px' }); });
}
function semPalco() { palco = null; $('#gl').remove(); fotos = ['claro', 'escuro'].map((m) => { const img = new Image(); img.className = 'reserva'; img.alt = ''; $('.mundo.' + m).append(img); return [img, m]; }); mede(); return Promise.all(fotos.map(([i]) => i.decode().catch(() => 0))); }

// mede a placa com a cortina ainda fechada e escolhe a nitidez que ela aguenta: nada muda de qualidade à vista de quem usa
function afina() {
  const gl = palco.renderer.getContext(), px = new Uint8Array(4), pinta = () => { sujo = true; desenha(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  const dprs = Math.min(devicePixelRatio || 1, palco.maxDpr), passos = [[2, true], [1.5, true], [1.5, false], [1.25, false], [1, false]].filter(([d], i) => !i || d <= dprs);
  for (const [d, r] of passos) { palco.maxDpr = Math.min(d, palco.maxDpr); palco.withReflections = r; palco.resize(vw, ch, vh); pinta(); const t = performance.now(); for (let i = 0; i < 4; i++) pinta(); cena.custo = (performance.now() - t) / 4; if (cena.custo < 15) return; }
}

// ---------------------------------------------------------------- quadro a quadro
let antes = performance.now(), parado = 0;
function anima(t) {
  const dt = Math.min(0.05, (t - antes) / 1000); antes = t; requestAnimationFrame(anima);
  if (cena.abrindo && cena.abre < 1) { cena.abre = clamp((t - cena.abrindo) / 2200); sujo = true; }
  const mexe = linha.anda(dt); linha.desenha();
  const px = ptr.x, py = ptr.y, k = 1 - Math.exp(-4 * dt); ptr.x += (ptr.ax - px) * k; ptr.y += (ptr.ay - py) * k; if (Math.abs(ptr.ax - px) + Math.abs(ptr.ay - py) > 0.002) sujo = true;
  if (mexe) sujo = true; if (sujo) { sujo = false; parado = 0; desenha(); } else if (parado++ < 2) desenha(); // cena parada não gasta bateria
}
function desenha() {
  if (!palco?.ready) return; const e = expo(cena.abre), r = palco.rig;
  Object.assign(r, { az: cena.az, el: cena.el + (1 - e) * (emPe ? -4 : 3), dist: cena.dist * (1 + (1 - e) * 0.16), fov: cena.fov, tx: 0, ty: cena.ty, tz: cena.tz, ox: 0, oy: cena.oy, lock: 0 });
  carro.esterca(emPe || reduzido ? 0 : (0.5 - linha.x) * 0.34);
  const { x } = linha; if (x <= 0) palco.render([ESCURO]); else if (x >= 1) palco.render([CLARO]); else palco.render([CLARO, ESCURO], linha.corte);
}

// ---------------------------------------------------------------- partida
async function baixa(url, passo) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const total = +r.headers.get('content-length') || 1e6, partes = []; let n = 0;
  if (!r.body) return r.arrayBuffer(); const le = r.body.getReader(); for (;;) { const { done, value } = await le.read(); if (done) break; partes.push(value); n += value.length; passo(Math.min(1, n / total)); }
  return new Blob(partes).arrayBuffer();
}
async function parte() {
  await document.fonts.load('800 100px Zalando', 'MEIOA').catch(() => 0); medeLetra(); mede(); linha.desenha(); await respira(); progresso(0.2);
  try {
    palco = new Stage($('#gl'), { maxDpr: grosso ? 1.75 : 2 }); const glb = await baixa('assets/model/r26.glb', (v) => progresso(0.2 + 0.25 * v));
    carro = await loadCar(glb); palco.scene.add(carro.root); mede(); CLARO.antes(); await respira();
    await palco.compile((p) => progresso(0.45 + 0.35 * p)); await palco.debut(respira); await quadro(); afina();
  } catch (e) { console.warn('Sem 3D neste aparelho: a página segue com fotos.', e); await semPalco(); }
  progresso(0.8); await quadro();
  // com a cortina ainda fechada, a cena já fica rodando
  requestAnimationFrame(anima); let fim; const pronto = new Promise((r) => (fim = r));
  addEventListener('resize', () => { clearTimeout(mede.t); mede.t = setTimeout(mede, 60); });
  if (!grosso) addEventListener('pointermove', (e) => { ptr.ax = (e.clientX / vw) * 2 - 1; ptr.ay = (e.clientY / vh) * 2 - 1; });
  larga($('.fio'), reduzido, () => { cena.abrindo = performance.now(); }).then(fim); await pronto;
  corpo.classList.remove('carregando'); linha.ativa = true; convida();
}
// a linha se mexe sozinha uma vez, para contar que dá para arrastar
async function convida() { if (reduzido) return; await espera(900); for (const [x, ms] of [[0.43, 620], [0.56, 640], [0.5, 0]]) { if (linha.mexeu || corpo.classList.contains('pegando')) return; linha.vai(x); await espera(ms); } }
parte();
if (location.hostname === 'localhost') window.r26 = { get palco() { return palco; }, get carro() { return carro; }, linha, cena, mede, pinta: (mundos) => { desenha(); palco.render(mundos.map((m) => ({ claro: CLARO, escuro: ESCURO })[m])); }, suja: () => (sujo = true), LOOKS, THREE };
