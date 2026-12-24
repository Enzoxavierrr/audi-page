import * as THREE from 'three';
import { Stage } from './stage.js';
import { loadCar } from './car.js';
import { applyLook, LOOKS } from './looks.js';
import Lenis from 'lenis';
import { Linha } from './linha.js';
import { Motor, DIVISA, BAT } from './motor.js';
import { RAIO } from './raio.js';
import { Forca } from './forca.js';
import { Som, monta } from './som.js';
import { Vento } from './vento.js';
import { Volante } from './volante.js';
import { Cabine } from './cabine.js';
import { Pedal } from './pedal.js';
import { Escolha } from './escolha.js';
import { Pintura, TINTAS } from './pintura.js';
import { Prato } from './prato.js';
import { Bateria } from './bateria.js';
import { progresso, larga, espera, quadro, respira } from './luzes.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], raiz = document.documentElement, corpo = document.body;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, expo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches, grosso = matchMedia('(pointer: coarse)').matches;

const fase = (t, a, b) => clamp((t - a) / (b - a)), suave = (t) => t * t * (3 - 2 * t), io = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

let palco, carro, motor, vento, cabine, prato, vw, vh, ch, emPe = false, sujo = true;
const cena = { dist: 12, oy: 0, metro: 300, abre: reduzido ? 1 : 0, abrindo: 0 }, ptr = { x: 0, y: 0, ax: 0, ay: 0 };
const linha = new Linha({ el: $('#linha'), pega: $('#pega'), area: $('#meio'), reduzido });
const olhar = (n) => n + (emPe ? 'Cima' : '');
const som = new Som(), forca = new Forca({ botao: $('#carga'), som, reduzido }), volante = new Volante({ el: $('#volante'), area: $('#asas'), som, reduzido }), pedal = new Pedal({ botao: $('#pedal'), area: $('#cabine'), som, reduzido });
const escolha = new Escolha({ el: $('#troca'), area: $('#pilotos'), som, reduzido, lado: (x, y) => { const a = (F.g.gira * Math.PI) / 180; return (x - vw / 2) * Math.cos(a) + (y - F.g.yc) * Math.sin(a) > 0 ? -1 : 1; } });
const pintura = new Pintura({ area: $('#meu'), pincel: $('#pincel'), roda: $('#roda'), lata: $('#latas'), som, reduzido });
const bateria = new Bateria({ niveis: $$('.bateria i'), convite: $$('.fale, .copia'), reduzido });
// os mundos: a mesma câmera, outra luz e outro material
// todos partem da mesma pose: o que um mexe não sobra para o outro
const G = { cam: 0, abre: 0, sobe: 1, vento: 0, tras: false, esterco: 0, cima: 0, entra: 0, luz: 0, painel: 0, pilar: 0, topo: 0, gira: 0, meu: 0, tinta: 0, vazio: 0, fim: 0 };
const neutro = () => { const c = carro.root; c.scale.y = 1; c.rotation.y = c.position.y = 0; palco.scene.environmentRotation.z = 0; carro.asas(0); carro.esterca(G.esterco); carro.pilar(0); vento.veste(0); cabine.acende(0); prato.veste(0); palco.shadow.rotation.y = 0; carro.tinta(TINTAS[0]); };
const solido = () => { carro.raio(false); carro.numero(27); motor.root.visible = false; neutro(); carro.asaVermelha(0); };
const CLARO = { antes() { solido(); applyLook(olhar('claro'), olhar('claro'), 0, palco, ptr); carro.cru(0); } };
const ESCURO = { antes() { solido(); applyLook(olhar('escuro'), olhar('escuro'), 0, palco, ptr); carro.cru(1); palco.lights.line.pos.x = (linha.x - 0.5) * (vw / cena.metro); } };
// raio X: nanquim no lado claro, luz no escuro
const raio = (soma, tinta, quente) => ({ semReflexo: true, antes() { carro.raio(true); motor.root.visible = true; neutro(); palco.floor.shadow = soma ? 0 : 0.2; RAIO.uSoma.value = soma; RAIO.uTinta.value.setRGB(...tinta); RAIO.uQuente.value.setRGB(...quente); } });
const RCLARO = raio(0, [0.047, 0.043, 0.043], [0.9, 0.27, 0]), RESCURO = raio(1, [0.88, 0.86, 0.83], [1, 0.32, 0.03]);
// reta: o carro na luz aberta, asas abertas, vento liso. Começa igual ao mundo claro e vai mudando com a câmera
const RETA = { antes() { solido(); applyLook(olhar('claro'), 'reta', G.cam, palco, ptr); carro.cru(0); carro.asas(G.abre); carro.asaVermelha(G.abre); vento.veste(G.vento, { cor: [0.047, 0.043, 0.043] }); } };
// curva: o reflexo é outro carro, de cabeça para baixo, com as luzes também viradas. Quem manda nele é o volante
const CURVA = { semReflexo: true, antes() {
  solido(); applyLook('curva', 'curva', 0, palco, ptr); for (const l of Object.values(palco.lights)) { l.pos.y *= -1; l.u.y *= -1; l.v.y *= -1; } palco.scene.environmentRotation.z = Math.PI;
  const { v, fecha } = volante, c = carro.root; c.scale.y = -1; c.rotation.y = -v * (!emPe ? 0.5 : v > 0 ? 0.2 : 0.45); /* no celular, mais que isso para a direita sai da tela */ c.position.y = 1.35 * G.sobe; carro.cru(1); carro.asas(1 - fecha); carro.asaVermelha(1); carro.esterca(-v * 0.48);
  vento.veste(G.vento, { fecha, curva: v, cor: [0.925, 0.91, 0.886] });
} };
// de cima e depois por dentro: o lado do piloto, pintado e de dia, e o da máquina, em carbono e de noite
const dentro = (de, por, cru, cor) => ({ semReflexo: true, antes() {
  solido(); const fora = G.topo > 0 ? (cru ? 'duplaEscura' : 'duplaClara') : por; if (G.luz > 0) applyLook(fora, cru ? 'cabEscura' : 'cabClara', G.luz, palco, { x: 0, y: 0 }); else applyLook(G.topo > 0 ? fora : de, fora, G.cima, palco, ptr);
  carro.cru(cru); carro.asas(G.abre); carro.asaVermelha(G.abre); carro.numero(G.topo > 0 && !cru ? 5 : 27); carro.pilar(G.pilar); cabine.acende(G.painel, cor);
} });
const PILOTO = dentro('reta', 'claroCima', 0, [0.047, 0.043, 0.043]), MAQUINA = dentro('escuroCima', 'escuroCima', 1, [0.925, 0.91, 0.886]);

// na plataforma: o carbono de um lado, a tinta escolhida do outro, e os dois giram juntos. Fora da cena o carro volta à pose pelo caminho mais curto
const gira = (cor) => { const a = pintura.viva ? pintura.ang : pintura.volta * G.meu * (1 - G.fim); carro.root.rotation.y = palco.shadow.rotation.y = a; prato.veste(suave(fase(G.meu, 0.7, 1)) * (1 - G.vazio) * (cor[0] > 0.5 ? 0.42 : 0.6), cor, a); };
const CRUA = { get semReflexo() { return !G.fim; }, antes() { solido(); G.fim ? applyLook('meuEscura', emPe ? 'duplaEscura' : 'escuro', G.fim, palco, ptr) : applyLook('duplaEscura', 'meuEscura', G.meu, palco, ptr); carro.cru(1); carro.numero(G.meu > 0.8 ? 5 : 27); gira([0.925, 0.91, 0.886]); } };
const PINTADA = TINTAS.map((t) => ({ semReflexo: true, antes() { solido(); applyLook('duplaClara', 'meuClara', G.meu, palco, ptr); carro.cru(0); carro.numero(5); carro.tinta(t); gira([0.047, 0.043, 0.043]); } }));

// ---------------------------------------------------------------- medidas
const frases = $$('.frase').map((f) => [...f.children]), nums = $$('.num'), pares = $$('.par'), notas = $$('.nota'), palavras = $$('.palavra').map((f) => [...f.children]), modos = $$('.modo'), titulos = $$('.titulo').map((f) => [...f.children]), valores = $$('.valor'), fatos = $$('.fato'), placas = $$('.placa'), fichas = $$('.ficha'), meus = $$('.seu').map((f) => [...f.children]), tons = $$('.tom'), paredes = $$('.parede'); let letra = null;
// largura de cada pedaço a 100 px e a altura das maiúsculas, medidas uma vez
function medeLetra() { const r = document.createRange(), w = (b) => { r.selectNodeContents(b); return r.getBoundingClientRect().width; }, fs = parseFloat(getComputedStyle(frases[0][0]).fontSize), c = document.createElement('canvas').getContext('2d'); c.font = '800 100px Zalando'; const m = c.measureText('M'); letra = { meio: (w(frases[0][0]) / fs) * 100, a: (w(frases[0][1]) / fs) * 100, alta: m.actualBoundingBoxAscent, sobe: 0 }; const d = c.measureText('M'), cx = d.fontBoundingBoxAscent, cd = d.fontBoundingBoxDescent; letra.sobe = (letra.alta / 2 - (cx - cd) / 2) / 100; const fn = parseFloat(getComputedStyle(nums[0]).fontSize); letra.num = nums.map((n) => ((n.firstElementChild.getBoundingClientRect().width + fn * 0.4) / fn) * 100); const fa = parseFloat(getComputedStyle(palavras[0][0]).fontSize); letra.pal = palavras.map((p) => p.map((b) => (w(b) / fa) * 100)); const ft = parseFloat(getComputedStyle(titulos[0][0]).fontSize); letra.tit = titulos.map((p) => p.map((b) => (w(b) / ft) * 100)); const fp = parseFloat(getComputedStyle(placas[0]).fontSize); letra.placa = placas.map((p) => (w(p) / fp) * 100); const fm = parseFloat(getComputedStyle(meus[0][0]).fontSize); letra.voce = medeVoceLetra(w); letra.seu = [w(meus[0][0].children[0]), w(meus[0][0].children[1]), w(meus[0][1])].map((x) => (x / fm) * 100); }
function medeVoceLetra(w) { const l = $$('.convite h2 span'), f = parseFloat(getComputedStyle(l[0]).fontSize); return l.map((b) => (w(b) / f) * 100); }
// pousa um pedaço pelo centro das maiúsculas
const pousa = (i, x, y, giro, fs) => frases.forEach((f) => { f[i].style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${giro}deg) translate(-50%,-50%) translateY(${(fs * letra.sobe).toFixed(2)}px)`; });

// a bateria mora na beirada de baixo: tudo o que pousava ali sobe um pouco
const FAIXA = 10;
function mede() {
  vw = raiz.clientWidth; vh = $('#meio').offsetHeight || innerHeight; ch = Math.max(vh, $('#gl')?.offsetHeight ?? 0); emPe = vw / vh < 0.85; const m = parseFloat(getComputedStyle($('.marca')).left);
  raiz.classList.toggle('em-pe', emPe); linha.medidas(vw, vh, ch); palco?.resize(vw, ch, vh);
  const dito = Math.max(...$$('.frente.claro .dito').map((d) => d.offsetHeight)); let fs, topo, base;
  // em tela larga a alça fica na altura das legendas, abaixo da sombra: o rótulo some antes de encostar nelas
  linha.folga = emPe ? 0 : m + 16 + Math.max(...$$('.frente.claro .dito').map((d) => { const r = document.createRange(); r.selectNodeContents(d); return r.getBoundingClientRect().width; }));
  if (emPe) {
    // celular: carro visto de cima, em pé, e a frase em arco em volta dele: sobe pela esquerda, o A no topo, desce pela direita
    base = vh - 20 - FAIXA - dito - 58; const alto = 58, borda = 12, vao = 12, cap = (s) => (vw - 1.92 * s) / 2 - borda - vao;
    // o carro ocupa a altura toda; só cede se a coluna da frase ficar estreita demais
    let s = 0; for (let v = 40; v < 400; v += 1) { const c = clamp(cap(v), 0, vh * 0.16), t = alto + c + 12; if (cap(v) < Math.min(40, vw * 0.105) || base - t < 5.42 * v) break; s = v; fs = (c / letra.alta) * 100; topo = t; }
    fs = Math.min(fs, ((5.3 * s) / letra.meio) * 100); const c = (fs * letra.alta) / 100, meioY = (topo + base) / 2; cena.metro = s;
    raiz.style.setProperty('--fs', fs + 'px'); const col = borda + c / 2; pousa(0, col, meioY, -90, fs); pousa(1, vw / 2, alto + (topo - 12 - alto) / 2, 0, fs); pousa(2, vw - col, meioY, 90, fs);
    Object.assign(cena, { az: 0, el: 89.6, fov: 14, ty: 0.4, tz: 0, yc: meioY }); raiz.style.setProperty('--dito', vh - 20 - FAIXA - dito + 'px'); raiz.style.setProperty('--pega', base + 30 - vh / 2 + 'px');
  } else {
    const vao = 0.3; fs = ((vw - 2 * m) / (letra.meio * 2 + letra.a + vao * 200)) * 100; fs = Math.min(fs, vh * 0.3); const larg = (fs / 100) * (letra.meio * 2 + letra.a + vao * 200), cap = (fs * letra.alta) / 100;
    // o carro pousa embaixo e cresce até encostar na frase: a câmera do teto cobre só o pé do A
    const chao = vh * 0.85, y0 = Math.max(56, vh * 0.075), topoDo = (s) => { const d = vh / (2 * Math.tan((7 * Math.PI) / 180) * s), h = 1.15 * Math.cos(2.6 / 57.3) + 1.65 * Math.sin(2.6 / 57.3); return chao - h * s * (d / (d + 1.65)); };
    let s = (vw * 0.66) / 1.92; while (s > 60 && topoDo(s) - cap * 0.86 < y0) s *= 0.985; const y = topoDo(s) - cap * 0.86; cena.metro = s;
    raiz.style.setProperty('--fs', fs + 'px'); const w = (letra.meio * fs) / 100; pousa(0, vw / 2 - larg / 2 + w / 2, y + cap / 2, 0, fs); pousa(1, vw / 2, y + cap / 2, 0, fs); pousa(2, vw / 2 + larg / 2 - w / 2, y + cap / 2, 0, fs);
    Object.assign(cena, { az: 180, el: 2.6, fov: 14, ty: 0, tz: -1.5, yc: chao }); raiz.style.setProperty('--dito', vh - 26 - FAIXA - dito + 'px'); raiz.style.setProperty('--pega', vh / 2 - 26 - FAIXA - dito / 2 + 'px');
  }
  // a câmera se afasta até um metro ocupar `metro` pixels no plano do alvo, e o quadro sobe ou desce até o alvo pousar em `yc`
  raiz.style.setProperty('--metro', cena.metro + 'px');
  cena.dist = vh / (2 * Math.tan((cena.fov * Math.PI) / 360) * cena.metro); cena.oy = (cena.yc / vh) * 2 - 1; medeForca(m, dito); medeAsas(m); medeCabine(m); medePilotos(m); medeMeu(m); medeVoce(m); T = meta = ondeRola(); calma = true; roteiro(); pousaReserva(); sujo = true;
}

// Meio combustão, meio elétrico. A linha para onde a força se divide: 400 de 750 kW. No carro, esse ponto é a divisória entre o motor e a bateria
const PARTE = 400 / 750, F = {};
const poe = (el, x, y) => { el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; };
function medeForca(m, dito) {
  const bh = clamp(vh * 0.1, 58, 92), alta = letra.alta / 100, css = (k, v) => raiz.style.setProperty(k, v); let fn, corte;
  // o topo das maiúsculas dentro da linha de texto
  const folga = (fs) => (0.5 - letra.sobe) * fs - (alta * fs) / 2; css('--bh', bh + 'px'); css('--tn', (0.5 - letra.sobe - alta / 2) * 0.85); if (!emPe) notas.forEach((n) => (n.style.transform = ''));
  if (emPe) {
    // celular: a linha deita. O carro continua visto de cima e em pé: bateria na metade de cima, motor na de baixo
    corte = 1 - PARTE; fn = ((vw - 28) / Math.max(...letra.num)) * 100; const cap = fn * alta, y = corte * vh, s = Math.min(vw * 0.33, (vh - y - cap - bh - 44 - FAIXA) / 1.6), xc = 0.62;
    F.a = { az: 0, el: 89.6, fov: 14, ty: 0.4, tz: 0, metro: cena.metro, xc: 0.5, yc: cena.yc }; F.b = { az: 0, el: 89.6, fov: 14, ty: 0.3, tz: DIVISA, metro: s, xc, yc: y };
    // o carro vai para a direita e abre uma coluna à esquerda: frase encostada na linha, legenda logo depois dela
    const col = vw * xc - 0.72 * s - m - 8; css('--col', col + 'px'); css('--fp', '20px'); const fp = clamp((col / Math.max(...pares.map((p) => p.offsetWidth))) * 20, 15, 30); css('--fp', fp + 'px'); const alt = pares[0].offsetHeight, nota = notas.map((n) => n.offsetHeight);
    poe(pares[0], m, y + 11); poe(notas[0], m, y + 11 + alt + 8); poe(pares[1], m, y - 9 - alt); poe(notas[1], m, y - 9 - alt - 8 - nota[1]);
    const x = (i) => (vw - (letra.num[i] * fn) / 100) / 2 + 4; poe(nums[0], x(0), vh - bh - 44 - FAIXA - cap - folga(fn)); poe(nums[1], x(1), Math.max(56, Math.min(y - 1.5 * s - cap / 2, y - 9 - alt - 8 - nota[1] - 14 - cap)) - folga(fn));
    poe(forca.botao, vw / 2, vh - bh / 2 - 18 - FAIXA); poe($$('.brilho')[0], vw * xc, y + 0.4 * s); poe($$('.brilho')[1], vw * xc, y - 0.45 * s);
  } else {
    corte = PARTE; const base = bh + 48 + FAIXA, chao = Math.min(vh * 0.785, vh - base), fp = clamp(vw * 0.0235, 15, 44), px = vw * corte; let s = Math.min(vw * 0.2, vh * 0.36);
    fn = Math.min(((vw - px - m - 14) / letra.num[1]) * 100, ((px - m - 14) / letra.num[0]) * 100, vh * 0.34); let cap = fn * alta; const topo = Math.max(20, vh * 0.1), sobra = () => chao - 0.97 * s - cap - fp * 1.25 - vh * 0.036 - topo; while (sobra() < 0 && s > 60) { s *= 0.985; if (cap > vh * 0.16) { fn *= 0.99; cap = fn * alta; } }
    const yn = chao - 0.97 * s - cap, yp = yn - fp * 1.25 - vh * 0.036; F.a = { az: 90, el: 3, fov: 11, ty: 0, tz: 0, metro: Math.min((vw * 0.9) / 5.4, vh * 0.42), xc: 0.5, yc: vh * 0.7 }; F.b = { az: 90, el: 1.6, fov: 10, ty: 0, tz: DIVISA, metro: s, xc: corte, yc: chao };
    poe(nums[0], px / 2 + m / 2 - (letra.num[0] * fn) / 200, yn - folga(fn)); poe(nums[1], (px + vw - m) / 2 - (letra.num[1] * fn) / 200, yn - folga(fn));
    css('--fp', fp + 'px'); pares.forEach((p, i) => poe(p, i ? px + fp * 0.5 : px - fp * 0.5 - p.offsetWidth, yp)); poe(forca.botao, px, vh - 22 - FAIXA - bh / 2);
    const z = (BAT.z0 + BAT.z1) / 2; poe($$('.brilho')[0], px - 0.35 * s, chao - 0.3 * s); poe($$('.brilho')[1], px + (DIVISA - z) * s, chao - 0.2 * s);
  }
  css('--fn', fn + 'px'); F.corte = corte; F.metro = F.b.metro;
}

// Meio reta, meio curva. A linha é o chão: os dois carros pisam nela, um de cada lado, e cada palavra fica atrás do seu
function medeAsas(m) {
  const alta = letra.alta / 100, cabeca = 56, rv = clamp(vh * 0.084, 48, 76), pe = rv + 20 + 16 + FAIXA, vao = 0.3, folga = (fs) => (0.5 - letra.sobe) * fs - (alta * fs) / 2; raiz.style.setProperty('--rv', rv + 'px');
  const util = (vh - cabeca - pe) / 2;
  if (emPe) {
    // celular: visto quase de trás, o carro enche a largura e a asa que abre fica de frente. A palavra vira duas linhas, cada uma na largura da tela
    const nota = Math.max(...modos.map((n) => n.offsetHeight)) + 14, larg = letra.pal.map((p) => p.map((w) => ((vw - 2 * m) / w) * 100)), linhas = Math.max(...larg.map((p) => p[0] + p[1])) * alta; let k = 1, s = (vw * 0.93) / 3.3;
    const pisa = 1.1, alto = () => k * linhas + 10 + nota + pisa * s; while (alto() > util && k > 0.2) { k *= 0.98; if (s > vw * 0.2) s *= 0.99; }
    const chao = cabeca + util, y = [chao - pisa * s - 10 - k * alta * (larg[0][0] + larg[0][1]), chao + pisa * s];
    palavras.forEach((p, i) => p.forEach((b, j) => { const f = larg[i][j] * k; b.style.fontSize = f + 'px'; poe(b, (vw - (letra.pal[i][j] * f) / 100) / 2, y[i] + j * (larg[i][0] * k * alta + 10) - folga(f)); }));
    poe(modos[0], m, y[0] - nota); poe(modos[1], m, y[1] + k * alta * (larg[1][0] + larg[1][1]) + 10 + 14); F.c = { az: 12, el: 0, fov: 12, ty: 0, tz: 0, metro: s, xc: 0.5, yc: chao };
  } else {
    const larg = letra.pal.map((p) => p[0] + p[1] + vao * 100), cheio = larg.map((w) => ((vw - 2 * m) / w) * 100), cap = Math.min(Math.max(...cheio) * alta, util * (vh < 480 ? 0.35 : 0.44)), s = Math.min((vw * 0.7) / 4.6, util * 0.6, util - cap - 6), fs = cheio.map((f) => Math.min(f, cap / alta)), chao = cabeca + util;
    palavras.forEach((p, i) => { const f = fs[i], c = f * alta, x = (vw - (larg[i] * f) / 100) / 2, y = i ? chao + 1.0 * s : chao - 1.0 * s - c; p.forEach((b, j) => { b.style.fontSize = f + 'px'; poe(b, x + (j ? ((letra.pal[i][0] + vao * 100) * f) / 100 : 0), y - folga(f)); }); });
    poe(modos[0], m, chao - 18 - modos[0].offsetHeight); poe(modos[1], vw - m - modos[1].offsetWidth, chao + 18); F.c = { az: 50, el: 0, fov: 10, ty: 0, tz: 0, metro: s, xc: 0.515, yc: chao };
  }
  poe(volante.el, vw / 2, vh - 20 - FAIXA - rv / 2);
}

// Meio piloto, meio máquina. As palavras ficam lá fora, na paisagem: aparecem pelas duas aberturas do halo
function medeCabine(m) {
  const alta = letra.alta / 100, folga = (fs) => (0.5 - letra.sobe) * fs - (alta * fs) / 2, hp = clamp(vh * 0.105, 62, 100), meia = vw / 2; raiz.style.setProperty('--hp', hp + 'px');
  // primeiro de cima, com a linha na espinha do carro; depois o olho do piloto, meio metro atrás do volante
  F.d = { az: 0, el: 84, fov: 14, ty: 0.7, tz: -0.1, metro: Math.max(vh, vw * 0.6) * 0.24, xc: 0.5, yc: vh * 0.52 };
  const coloca = (fs, y, xs) => titulos.forEach((t, i) => t.forEach((b, j) => { b.style.fontSize = fs + 'px'; poe(b, xs[i][j], y[j] - folga(fs)); })), dentroDe = (fv, l, y, xs) => valores.forEach((v, i) => { v.style.fontSize = fv + 'px'; v.style.width = l + 'px'; poe(v, xs[i], y - folga(fv)); });
  if (emPe) {
    // em pé: o título em cima do halo, os números na abertura dele, o volante e o pedal embaixo. Em tela curta tudo encolhe junto
    const larg = meia - m - 10, fs = Math.min(...letra.tit.map((t) => (larg / Math.max(...t)) * 100)), c = fs * alta, topo = 70 + c * 2 + 24, base = hp + 104 + FAIXA, k = Math.min(1, (vh - topo - base) / (1.266 * vw)), dist = 0.6, yc = topo + 0.776 * vw * k + (vh - topo - base - 1.266 * vw * k) * 0.45, metro = (vw * k * 0.98) / 0.38;
    F.e = { az: 0, el: 14, fov: (Math.atan(vh / (2 * dist * metro)) * 360) / Math.PI, ty: 0.7, tz: -0.42, metro, xc: 0.5, yc };
    coloca(fs, [70, 78 + c], [[m, m], [meia + 10, meia + 10]]); // na velocidade o ângulo abre e a janela encolhe: os números já nascem no lugar de quem está correndo
    const q = Math.tan((F.e.fov * Math.PI) / 360) / Math.tan(((F.e.fov + 6) * Math.PI) / 360), vao = meia - m - vw * 0.1 * k, fv = Math.min(vao / 2.64, (0.3 * vw * k * q - 38) / alta); dentroDe(fv, vao, yc - 0.366 * vw * k * q - (fv * alta + 20) / 2, [m, vw - m - vao]);
  } else {
    F.e = { az: 0, el: 11, fov: 68, ty: 0.7, tz: -0.42, metro: vh / (2 * Math.tan((34 * Math.PI) / 180) * 0.5), xc: 0.5, yc: vh / 2 };
    const vao = vh * 0.05, larg = meia - m - vao, junto = letra.tit.map((t) => t[0] + t[1] + 30), fs = Math.min(...junto.map((t) => (larg / t) * 100), vh * 0.115), y = vh * 0.262 - (fs * alta) / 2, xs = junto.map((w, i) => (i ? meia + vao : m) + (larg - (w * fs) / 100) / 2);
    coloca(fs, [y, y], xs.map((x, i) => [x, x + ((letra.tit[i][0] + 30) * fs) / 100])); const fv = Math.min((larg - 80) / 2.64, vh * 0.2); dentroDe(fv, larg, vh * 0.278 - (fv * alta) / 2, [m, meia + vao]);
  }
  const alto = Math.max(...fatos.map((f) => f.offsetHeight)); poe(fatos[0], m, vh - FAIXA - (emPe ? 20 + hp + 26 : 26) - alto); poe(fatos[1], vw - m - fatos[1].offsetWidth, vh - FAIXA - (emPe ? 20 + hp + 26 : 26) - alto); poe(pedal.botao, meia, vh - 20 - FAIXA - hp / 2);
}

// Meio Brasil, meio Alemanha. O carro de cima, na diagonal, e a tela como uma carta de baralho: o que está num canto se repete no canto oposto
function medePilotos(m) {
  const alta = letra.alta / 100, folga = (fs) => (0.5 - letra.sobe) * fs - (alta * fs) / 2, graus = 180 / Math.PI, yt = vh - FAIXA - (emPe ? 38 : 46), pe = FAIXA + (emPe ? 74 : Math.max(66, vh * 0.09) * 0.42), vao = emPe ? 16 : Math.max(14, vh * 0.03);
  // a inclinação foge do nome da página, no canto de cima
  const gira = emPe ? 180 - Math.max(30, Math.atan(vw / 2 / (vh / 2 - 44)) * graus) : 90 + Math.max(33, Math.atan((vh / 2 - 28) / (vw / 2 - 190)) * graus), a = gira / graus, nx = Math.cos(a), ny = Math.sin(a);
  const yc = vh * (emPe ? 0.485 : 0.5), y5 = emPe ? 68 : Math.max(66, vh * 0.09), maior = emPe ? Math.min(((vw - 2 * m) * 68) / letra.placa[1], (vh * 0.13) / alta) : (vh * 0.27) / alta;
  let metro = emPe ? Math.min(vw / 4.05, vh * 0.118) : Math.min(vh * 0.194, vw * 0.125), fs, y27, anda, topo, base; const beira = (y, d) => vw / 2 + (d - (y - yc) * ny) / nx; // onde a linha passa nesta altura, depois de andar `d` para o lado escuro
  const linhas = fichas.map((f) => [...f.children].map((p) => [p.offsetTop, p.offsetHeight, p.offsetWidth]));
  // a linha para fora do carro sem cortar o 27, o convite nem o que está escrito dos dois lados. Se não couber, quem cede é o tamanho
  for (let n = 0; n < 14; n++, metro *= 0.985) {
    anda = metro * (emPe ? 1.04 : 1.12); fs = maior; do { y27 = vh - pe - fs * alta; } while (fs > 60 && (m + (letra.placa[1] * fs) / 100 > beira(y27, anda) - 8 || (!emPe && m + (letra.placa[1] * fs) / 100 > beira(yt, anda) - 262)) && (fs *= 0.985));
    topo = y5 + fs * alta + vao; base = y27 - vao - fichas[1].offsetHeight; if (linhas[0].every(([y, h, w]) => vw - m - w > beira(topo + y + h, -anda) + 4) && linhas[1].every(([y, , w]) => m + w < beira(base + y, anda) - 4)) break;
  }
  F.g = { az: 0, el: 89.4, fov: 14, ty: 0.5, tz: 0, metro, xc: 0.5, yc, gira, anda }; const w = letra.placa.map((l) => (l * fs) / 100), dir = m + w[1];
  placas.forEach((p, i) => { p.style.fontSize = fs + 'px'; poe(p, i ? m : vw - m - w[0], (i ? y27 : y5) - folga(fs)); });
  poe(fichas[0], vw - m - fichas[0].offsetWidth, topo); poe(fichas[1], m, base); poe(escolha.el, emPe ? m + 108 : clamp((dir + beira(yt, metro)) / 2, dir + 130, Math.min(vw / 2 + 80, beira(yt, anda) - 122)), yt);
}

// Meio seu. As duas palavras se encontram na linha; no celular, uma embaixo da outra. O carro fica do tamanho que ainda gira inteiro na tela
function medeMeu(m) {
  const alta = letra.alta / 100, folga = (fs) => (0.5 - letra.sobe) * fs - (alta * fs) / 2, [meio, todo, seu] = letra.seu, larga = Math.max(meio, todo), baixa = !emPe && vh < 480, me = Math.max(m, 32); let fs, y0, metro, yc, el;
  if (emPe) { fs = Math.min(((vw - m - me) / larga) * 100, (vh * 0.112) / alta); y0 = 66; metro = Math.min((vw * 0.96) / 6.2, vh * 0.1); el = 29; yc = mix(y0 + fs * alta * 2 + 14, vh - 200 - FAIXA, 0.56); }
  else { fs = Math.min(((vw / 2 - m) / (larga + 12)) * 100, (vh * 0.3) / alta); y0 = Math.max(60, vh * 0.135); metro = baixa ? Math.min(vw * 0.1, vh * 0.23) : Math.min((vw * 0.8) / 5.9, vh * 0.265); el = 11; yc = vh * (baixa ? 0.58 : 0.6); }
  F.m = { az: 136, el, fov: 20, ty: 0.45, tz: 0, metro, xc: 0.5, yc }; const cap = fs * alta, vao = emPe ? 14 : fs * 0.12;
  meus.forEach(([a, b]) => { a.style.fontSize = b.style.fontSize = fs + 'px'; poe(a, emPe ? me - fs * 0.03 : vw / 2 - vao - a.offsetWidth, y0 - folga(fs)); poe(b, emPe ? me - fs * 0.03 : vw / 2 + vao, y0 + (emPe ? cap + vao : 0) - folga(fs)); });
  const yb = vh - FAIXA - (emPe ? 42 : 48), lata = $('#latas'), yn = emPe ? yb - 56 : yb; poe(lata, vw - m - lata.offsetWidth, yb - lata.offsetHeight / 2); const xr = m + (baixa ? 56 : 24); poe(pintura.roda, xr, yn); $$('.gire').forEach((n) => poe(n, xr + 34, yn - n.offsetHeight / 2)); tons.forEach((n) => (baixa ? poe(n, vw - m - n.offsetWidth, yb - 34 - n.offsetHeight) : poe(n, vw - m - n.offsetWidth - (emPe ? 0 : lata.offsetWidth + 20), yn - n.offsetHeight / 2)));
  F.m.pincel = emPe ? yb - 128 : baixa ? yb : vh * 0.83; pintura.pincel.classList.toggle('curto', baixa); pintura.medidas({ w: vw, metro, todo: Math.max(0.05, 0.5 - (2.75 * metro) / vw) });
}

// A outra metade é você. No computador, a pose de frente da abertura, com meio carro. No celular a linha deita: o carro visto de cima, cortado ao meio, e o convite embaixo dela
function medeVoce(m) {
  const c = $('.convite'), css = (k, v) => c.style.setProperty(k, v), larg = Math.max(...letra.voce);
  c.classList.toggle('curto', emPe && vh < 650); c.classList.toggle('baixo', !emPe && vh < 480);
  if (emPe) {
    const cabe = vh * (vh < 650 ? 0.7 : 0.62); let fs = Math.min(((vw - 2 * m) / larg) * 100, (vh * 0.086 * 100) / letra.alta); css('--fv', fs + 'px'); while (c.offsetHeight > cabe && fs > 24) css('--fv', (fs *= 0.96) + 'px');
    // o bico só sobe até a altura do cabeçalho quando passa entre o nome e o botão de som
    const y = vh - c.offsetHeight, metro = Math.max((y - 56) / 2.74, Math.min((y - 16) / 2.74, (vw / 2 - 105) / 0.98)); css('--yv', y + 'px'); F.v = { az: 0, el: 89.4, fov: 14, ty: 0.4, tz: 0, metro: Math.min(metro, (vw * 0.92) / 1.96), xc: 0.5, yc: y };
  } else {
    const chao = vh * 0.85; let fs = Math.min(((vw / 2 - m - 30) / larg) * 100, vh * 0.145); css('--yv', '0px'); css('--fv', fs + 'px'); const pe = c.lastElementChild; while (pe.offsetTop + pe.offsetHeight > vh - 26 && fs > 20) css('--fv', (fs *= 0.96) + 'px');
    F.v = { az: 180, el: 2.6, fov: 14, ty: 0, tz: -1.5, metro: Math.min((vw / 2 - m) / 1.04, (chao - 62) / 1.32), xc: 0.5, yc: chao };
  }
}

// ---------------------------------------------------------------- roteiro: a rolagem manda na câmera e na linha
// T conta alturas de tela. 0 a 1: a linha varre tudo de claro e a câmera dá a volta. 1 a 1,9: ela volta como um scanner, e o que ela passa vira
// raio X, com os números já entrando atrás. 1,7 a 2,3: ela para na divisória, a frase e o botão aparecem e o raio X segue sozinho pelo resto do carro.
// 3 a 4,1: o carro volta a ser sólido, a câmera desce até o chão e a linha gira até virar o asfalto. 3,8 a 4,4: o reflexo sai de dentro dele.
// 5,5 a 6,6: o reflexo volta para o chão, a câmera sobe e a linha gira até a espinha do carro. 6,5 a 7,3: mergulho por dentro do aro do halo até o banco.
// 8,6 a 9,7: sai por onde entrou, girando com a linha presa à espinha do carro, até ele parar na diagonal.
// 11,65 a 12,75: a linha se solta do carro e fica de pé, a câmera desce em volta dele. 12,75 a 13,2: a primeira tinta escorre da linha.
// 14,7 a 15,1: a tinta escorre de novo e cobre a metade pintada do carro. 15 a 16: a câmera volta à frente dele, como na abertura, e do lado vazio entra o convite
// T segue a rolagem, mas com limite: numa rolagem brusca as cenas passavam em dois ou três quadros, claro e escuro trocavam de lado e a tela piscava.
// Onde nada se move ele corre, então o atraso quase não aparece. Um salto de verdade (barra de rolagem, tecla End) vai direto.
// O terceiro número freia a entrada e a saída do cockpit. Com pressa os textos nem entram: só o carro conta a história, e eles voltam quando a rolagem acalma
const PASSAGENS = [[0, 2.35], [3, 4.5], [5.5, 6.3], [6.3, 7.35, 0.62], [8.6, 9.3, 0.62], [9.3, 9.8], [11.62, 13.3], [14.65, 16.05]], RITMO = 3.2;
let T = 0, meta = 0, tt = 0, calma = true, virou = false, frente = 1.04, frenteAlvo = 1.04, pronta = false;
const ondeRola = () => Math.max(0, scrollY) / vh;
// salto de uma ponta à outra é corte seco: o texto da cena que ficou para trás some junto com ela
let corte = 0; const corta = () => { document.body.style.setProperty('--some', '0s'); clearTimeout(corte); corte = setTimeout(() => document.body.style.removeProperty('--some'), 150); };
function segue(dt) {
  const novo = ondeRola(), salto = Math.abs(novo - meta) > 1.2; meta = novo; if (T === meta) return;
  if (salto) corta();
  if (salto || reduzido) T = meta; else {
    const s = Math.sign(meta - T), v = RITMO * clamp(Math.abs(meta - T) / 4, 1, 1.7);
    for (let resta = dt, i = 0; i < 4 && resta > 1e-6 && T !== meta; i++) {
      const passa = PASSAGENS.find(([a, b]) => (s > 0 ? T >= a && T < b : T > a && T <= b)), bordas = PASSAGENS.flat().filter((b) => (b - T) * s > 0);
      const fim = bordas.length ? (s > 0 ? Math.min(...bordas) : Math.max(...bordas)) : meta, ate = s > 0 ? Math.min(meta, fim) : Math.max(meta, fim), vel = passa ? v * (passa[2] ?? 1) : v * 3, falta = Math.abs(ate - T), anda = vel * resta;
      if (anda >= falta) { T = ate; resta -= falta / vel; } else { T += s * anda; resta = 0; }
    }
  }
  const atraso = Math.abs(meta - T); calma = atraso < (calma ? 1.6 : 0.7); roteiro();
}
function roteiro() {
  const t = (tt = reduzido ? (T < 0.5 ? 0 : T < 3.5 ? 3 : T < 6 ? 5 : T < 9 ? 8 : T < 12 ? 11 : T < 15 ? 14 : 16.4) : T);
  if (reduzido && virou !== t > 1) { virou = t > 1; G.tras = false; linha.deita(virou && emPe); linha.x = virou ? F.corte : linha.alvo; frente = linha.deitada ? 1.04 : -0.04; }
  if (!virou && t > 1 && linha.fora) { virou = true; linha.deita(emPe); frente = linha.x; } else if (virou && t <= 1 && linha.fora) { virou = false; linha.deita(false); linha.x = 1.04; }
  if (virou && linha.deitada !== emPe) { linha.deita(emPe); linha.x = F.corte; frente = emPe ? 1.04 : -0.04; }
  const fora = linha.deitada ? -0.04 : 1.04;
  if (!virou) linha.guia = t > 1 ? 1.04 : t < 0.03 ? null : mix(linha.alvo, 1.04, suave(fase(t, 0.03, 0.8)));
  else { linha.guia = mix(fora, F.corte, t > 1 ? suave(fase(t, 1.05, 1.9)) : 0); frenteAlvo = t < 1.7 ? linha.guia : mix(F.corte, linha.deitada ? 1.04 : -0.04, suave(fase(t, 1.7, 2.35)));
    // o sólido volta pelo mesmo lado e desta vez atravessa o carro inteiro
    if (t > 3) { G.tras = true; frenteAlvo = mix(linha.deitada ? 1.04 : -0.04, linha.deitada ? -0.04 : 1.04, suave(fase(t, 3, 3.6))); } }
  G.cam = suave(fase(t, 3.05, 4.1)); G.abre = suave(fase(t, 3.95, 4.35)) * (1 - suave(fase(t, 5.7, 6.1))); G.sobe = 1 - suave(fase(t, 3.75, 4.3)) * (1 - suave(fase(t, 5.5, 5.85))); G.vento = suave(fase(t, 4, 4.5)) * (1 - fase(t, 5.5, 5.75));
  G.cima = suave(fase(t, 5.8, 6.6)); G.entra = suave(fase(t, 6.45, 7.3)) * (1 - suave(fase(t, 8.6, 9.5))); G.luz = suave(fase(t, 6.8, 7.3)) * (1 - suave(fase(t, 8.65, 9.15))); G.painel = suave(fase(t, 6.95, 7.35)) * (1 - suave(fase(t, 8.75, 9.1))); G.pilar = suave(fase(t, 6.9, 7.3)) * (1 - suave(fase(t, 8.65, 9.05)));
  G.topo = suave(fase(t, 8.6, 9.7)); G.gira = F.g.gira * suave(fase(t, 8.7, 9.75)); if (virou && t > 4.6 && !linha.deitada) linha.guia = 0.5; // deitada, ela não mostra o x: é a hora de ir para o meio
  G.meu = suave(fase(t, 11.65, 12.75)); G.tinta = suave(fase(t, 12.75, 13.2)); G.vazio = suave(fase(t, 14.7, 15.1)); G.fim = suave(fase(t, 15, 16));
  const vira = virou ? suave(fase(t, 3.15, 4.05)) : 0; linha.giro = vira * (linha.deitada ? 180 : 90) - 90 * G.cima + G.gira + (180 - F.g.gira) * suave(fase(t, 11.65, 12.6)) + (linha.deitada ? 90 * suave(fase(t, 15.05, 15.9)) : 0); linha.pivo = vira ? mix(mix(mix(F.b.yc, F.c.yc, G.cam), mix(F.d.yc, F.g.yc, G.topo), G.cima), F.e.yc, G.entra) : null; if (G.fim) linha.pivo = mix(linha.pivo, F.v.yc, G.fim);
  linha.ativa = pronta && t < 0.08; corpo.classList.toggle('c-meio', t < 0.1); corpo.classList.toggle('c-som', virou && t > 1.62); corpo.classList.toggle('c-forca', calma && virou && t > 1.62 && t < 3.08); corpo.classList.toggle('c-botao', calma && virou && t > 1.84 && t < 3.03); corpo.classList.toggle('c-asas', calma && virou && t > 3.95 && t < 5.6); corpo.classList.toggle('c-volante', calma && virou && t > 4.2 && t < 5.55); corpo.classList.toggle('c-mergulho', virou && t > 6.4 && t < 7.1); corpo.classList.toggle('c-sobe', virou && t > 8.62 && t < 9.4); corpo.classList.toggle('c-cabine', calma && virou && t > 7.13 && t < 8.68); corpo.classList.toggle('c-pedal', calma && virou && t > 7.25 && t < 8.62); corpo.classList.toggle('c-pilotos', calma && virou && t > 9.45 && t < 11.68); corpo.classList.toggle('c-troca', calma && virou && t > 9.6 && t < 11.62); corpo.classList.toggle('c-parede', virou && t > 12.45); corpo.classList.toggle('c-meu', calma && virou && t > 12.45 && t < 14.72); corpo.classList.toggle('c-pinta', calma && virou && t > 13.12 && t < 14.68); corpo.classList.toggle('c-voce', calma && virou && t > 15.78);
  $('#pega').tabIndex = linha.ativa ? 0 : -1; $('#volante').tabIndex = virou && t > 4.2 && t < 5.55 ? 0 : -1; escolha.el.tabIndex = virou && t > 9.6 && t < 11.62 ? 0 : -1; pintura.pincel.tabIndex = pintura.roda.tabIndex = virou && t > 13.12 && t < 14.68 ? 0 : -1; if (fotos && fotos.cena !== cenaFoto()) pousaReserva(); sujo = true;
}
const K = {}; const quadroDe = (a, b, k) => { for (const n in b) K[n] = n === 'metro' ? Math.exp(mix(Math.log(a[n]), Math.log(b[n]), k)) : mix(a[n], b[n], k); };

// sem 3D: fotos do carro nos dois mundos, na mesma escala e no mesmo ponto do modelo. Em metros: meia largura e quanto sobra acima do ponto
const FOTO = { frente: [1.3, 1.3], cima: [1.15, 2.95], 'raio-lado': [3.6, 1.3], 'raio-cima': [1.15, 3.55], 'asas-lado': [3.9, 1.7], 'asas-tras': [1.9, 1.7], 'cabine-larga': [0.85, 0.34], 'cabine-pe': [0.3, 0.5], pilotos: [1.15, 2.95], 'meu-lado': [3.1, 1.15], 'meu-pe': [3.1, 1.75] }; let fotos = null;
const cenaFoto = () => (!virou ? 0 : tt < 3.6 ? 1 : tt < 6.3 ? 2 : tt < 9.1 ? 3 : tt < 12.2 ? 4 : tt < 15.3 ? 5 : 6), fotoMeu = (i) => `assets/img/meu-${emPe ? 'pe' : 'lado'}-${i}.webp`;
function pousaReserva() {
  if (!fotos) return; fotos.cena = cenaFoto(); if (fotos.cena === 5 && fotos.tem !== emPe) { fotos.tem = emPe; TINTAS.forEach((_, i) => (new Image().src = fotoMeu(i))); }
  const fim = fotos.cena === 6; // a última cena usa a foto escura da abertura; do outro lado da linha não há carro
  for (const [img, m, n] of fotos) {
    const v = [emPe ? 'cima' : 'frente', emPe ? 'raio-cima' : 'raio-lado', emPe ? 'asas-tras' : 'asas-lado', emPe ? 'cabine-pe' : 'cabine-larga', 'pilotos', emPe ? 'meu-pe' : 'meu-lado'][n], [lado, sobe] = FOTO[v], q = n ? [0, F.b, F.c, F.e, F.g, F.m][n] : fim ? F.v : { xc: 0.5, yc: cena.yc, metro: cena.metro }, src = n === 5 ? fotoMeu('cru') : `assets/img/${v}-${m}.webp`; if (!q) continue; if ((n < 5 || (m === 'escuro' && fotos.cena > 3)) && !img.src.endsWith(src)) img.src = src;
    Object.assign(img.style, { width: 2 * lado * q.metro + 'px', left: vw * q.xc - lado * q.metro + 'px', top: q.yc - (n === 2 && m === 'escuro' ? 0 : sobe) * q.metro + 'px' }); img.classList.toggle('apagada', fim ? n > 0 || m === 'claro' : n !== fotos.cena); img.classList.toggle('pisa', n === 2); img.classList.toggle('cheia', n === 3); if (n === 4) Object.assign(img.style, { transformOrigin: `${lado * q.metro}px ${sobe * q.metro}px`, transform: `rotate(${q.gira}deg)` });
  }
}
// as três faixas de tinta, cada uma com a foto da sua cor
function tinge(qt, qs) {
  const [lado] = FOTO['meu-lado'], larg = 2 * lado * F.m.metro, esq = vw * F.m.xc - larg / 2, come = G.vazio ? mix(linha.em(linha.x).x, vw, G.vazio) : -1e4;
  [[pintura.cor, -1e4, qt], [pintura.antes, qt, qs], [0, qs, 1e4]].forEach(([i, de, b], k) => { const a = Math.max(de, come), img = fotos.seu[k], vale = b - a > 0.5 && a < vw; img.style.visibility = vale ? '' : 'hidden'; if (!vale) return; const src = fotoMeu(i); if (!img.src.endsWith(src)) img.src = src; img.style.clipPath = `inset(0 ${Math.max(0, esq + larg - b).toFixed(1)}px 0 ${Math.max(0, a - esq).toFixed(1)}px)`; });
}
function semPalco() { palco = null; pintura.fixo = true; raiz.classList.add('sem-3d'); $('#gl').remove(); fotos = ['claro', 'escuro'].flatMap((m) => [0, 1, 2, 3, 4, 5, ...(m === 'claro' ? [5, 5] : [])].map((n) => { const img = new Image(); img.className = 'reserva apagada'; img.alt = ''; $('.mundo.' + m).append(img); return [img, m, n]; })); fotos.seu = fotos.filter(([, m, n]) => m === 'claro' && n === 5).map(([i]) => i); mede(); return Promise.all(fotos.map(([i]) => i.decode().catch(() => 0))); }

// mede a placa com a cortina ainda fechada e escolhe a nitidez que ela aguenta: nada muda de qualidade à vista de quem usa.
// Vale a cena mais pesada, não a abertura: a volta dos dois carros e o mergulho no cockpit custam bem mais
const PESADAS = [0, 5, 6.9], FOLGA = 8, LIMITE = 14; // ms por quadro. Com folga sobra metade para o navegador e para o que mais estiver aberto
async function afina() {
  const gl = palco.renderer.getContext(), px = new Uint8Array(4), pinta = () => { const t = performance.now(); desenha(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
  // vai até a cena, mede e volta para a abertura antes de soltar o quadro. A placa parada anda devagar: primeiro ela esquenta, e vale o melhor tempo.
  // Em fatias curtas, para as luzes da largada não engasgarem
  const custo = (t, ms) => { linha.x = 1.04; T = t; roteiro(); if (t > 1) linha.x = 0.5; const fim = performance.now() + ms; while (performance.now() < fim) pinta(); let q = 1e3; for (let i = 0; i < 4; i++) { const c = pinta(); q = Math.min(q, c); if (c > 40) break; } linha.x = 1.04; T = meta = 0; roteiro(); linha.x = linha.alvo; frente = frenteAlvo = 1.04; G.tras = false; sujo = true; return q; };
  // o tempo cresce com o número de pixels: uma medida na nitidez cheia basta para saber as outras
  const cheia = Math.min(devicePixelRatio || 1, palco.maxDpr); cena.custo = 0; for (const t of PESADAS) { let q = 1e3; for (let i = t ? 2 : 4; i--; ) { q = Math.min(q, custo(t, 30)); await respira(); } cena.custo = Math.max(cena.custo, q); }
  const em = (d) => 1 + Math.max(0, cena.custo - 1) * (d / cheia) ** 2, niveis = [cheia, 1.75, 1.5, 1.25, 1].filter((d) => d <= cheia); let d = niveis.find((d) => em(d) <= FOLGA) ?? 1;
  // abaixo de 1,5 a perda aparece: só quando a placa não daria conta nem do quadro inteiro
  if (d < 1.5 && cheia >= 1.5 && em(1.5) <= LIMITE) d = 1.5; palco.withReflections = em(d) <= LIMITE; palco.maxDpr = d; palco.resize(vw, ch, vh); sujo = true;
}

// ---------------------------------------------------------------- quadro a quadro
let antes = performance.now(), parado = 0;
function anima(t) {
  const dt = Math.min(0.05, (t - antes) / 1000); antes = t; requestAnimationFrame(anima);
  if (cena.abrindo && cena.abre < 1) { cena.abre = clamp((t - cena.abrindo) / 2200); sujo = true; }
  lenis?.raf(t); segue(dt); if (virou !== tt > 1) roteiro(); // rolagem rápida: a troca de cena espera a linha sair da tela
  let mexe = linha.anda(dt); linha.desenha(); const q = frente; frente += (frenteAlvo - frente) * (reduzido ? 1 : 1 - Math.exp(-13 * dt)); if (Math.abs(frenteAlvo - frente) < 0.0004) frente = frenteAlvo; if (q !== frente) mexe = true;
  if (volante.anda(dt, virou && tt > 4.2 && tt < 5.55 && pronta)) { mexe = true; raiz.style.setProperty('--fecha', volante.fecha.toFixed(3)); } const naCena = virou && tt > 1.84 && tt < 3.03, aceso = forca.anda(dt, naCena && pronta); if (aceso || forca.pintou !== forca.f) { raiz.style.setProperty('--forca', forca.f.toFixed(3)); raiz.style.setProperty('--carga', forca.carga.toFixed(4)); forca.pintou = forca.f; mexe = true; }
  if (escolha.anda(dt, virou && tt > 9.6 && tt < 11.62 && pronta)) { mexe = true; if (palco && escolha.passo) carro.gira(carro.angulo + dt * 26 * escolha.passo); } if (pintura.anda(dt, virou && tt > 13.12 && tt < 14.68 && pronta)) mexe = true; linha.desvio = escolha.s * F.g.anda * G.topo + (0.5 - pintura.x) * vw * fase(G.meu, 0.9, 1);
  const naCabine = virou && tt > 7.25 && tt < 8.62; if (pedal.anda(dt, naCabine && pronta) || cabine?.dito === '') {
    cabine?.anda(reduzido ? 0 : dt, pedal); mexe = true; if (!reduzido) valores[0].firstElementChild.firstElementChild.style.transform = `scale(${(1 + pedal.batida * 0.032).toFixed(4)})`; corpo.classList.toggle('c-corre', pedal.correndo && naCabine);
    [Math.round(pedal.bpm), Math.round(pedal.v)].forEach((n, i) => { const e = valores[i].querySelector('b'), um = n > 99 && n < 200; if (+e.dataset.n !== n) { e.dataset.n = n; e.firstElementChild.textContent = um ? '1' : ''; e.lastElementChild.textContent = um ? String(n).slice(1) : n; } });
  }
  if (pronta) bateria.anda(dt, tt, virou && tt > 15.78, forca.carga);
  som.anda([forca.saida, pedal.saida, escolha.saida].reduce((a, b) => (b?.nivel > (a?.nivel ?? 0) ? b : a) ?? forca.saida));
  // o motor gira devagar enquanto a cena está na tela; com a força, tudo acelera
  if (palco && virou && (!reduzido || aceso) && (G.cima < 1 || pedal.v)) { const r = reduzido ? 0 : 1; if (r && G.cam > 0) { carro.gira(carro.angulo + dt * (22 * G.cam * (1 - G.cima) + pedal.v * 0.78)); vento.anda(dt); } motor.gira(motor.angulo + dt * r * (1.7 + 15 * forca.vel + 5 * forca.f)); RAIO.uFase.value = (RAIO.uFase.value + dt * r * (0.9 + 1.5 * forca.vel)) % 1; if (forca.vel && r) carro.gira(carro.angulo + dt * 26 * forca.vel); mexe = true; }
  const px = ptr.x, py = ptr.y, k = 1 - Math.exp(-4 * dt); ptr.x += (ptr.ax - px) * k; ptr.y += (ptr.ay - py) * k; if (Math.abs(ptr.ax - px) + Math.abs(ptr.ay - py) > 0.002) sujo = true;
  if (mexe) sujo = true; if (sujo) { sujo = false; parado = 0; desenha(); } else if (parado++ < 2) desenha(); // cena parada não gasta bateria
}
// a parede atrás do carro muda junto com ele, na mesma borda
function pinta(qt, qs) { [[1, qt, pintura.cor], [0, qs, pintura.antes]].forEach(([i, q, cor]) => { const p = paredes[i]; p.style.transform = `translate3d(${Math.min(0, q - vw).toFixed(1)}px,0,0)`; if (p.cor !== cor) { p.cor = cor; p.style.backgroundColor = TINTAS[cor].fundo ?? '#dcd9d4'; } }); const y = F.m.pincel, { x } = linha.em(linha.x); pintura.pincel.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
// até onde a tinta nova já escorreu e até onde vai a anterior; dali em diante é a pintura do R26
function bordas(x) { const fim = vw * 1.02, qs = G.tinta < 1 ? mix(x, fim, G.tinta) : fim; return [Math.min(qs, mix(x, fim, pintura.frente)), qs, fim]; }
function desenha() {
  if (fotos && G.meu > 0) { const [qt, qs] = bordas(linha.em(linha.x).x); pinta(qt, qs); tinge(qt, qs); }
  if (!palco?.ready) return; const e = expo(cena.abre), r = palco.rig, t = tt, volta = io(fase(t, 0, 1.05)), perto = suave(fase(t, 1, 2.15)), chao = G.cam;
  // no mergulho a câmera continua olhando para baixo até quase entrar: é por ali que ela passa sem encostar no carro
  // a mesma vista de cima pode ser um giro da câmera ou uma volta em torno do carro: troca-se um pelo outro lá no alto, e a descida já é em volta dele
  let rola = G.gira;
  if (G.meu > 0) { quadroDe(F.g, F.m, G.meu); const k = fase(G.meu, 0, 0.15); K.az = F.g.gira * k + (F.m.az - F.g.gira) * G.meu; rola *= 1 - k; if (G.fim) quadroDe({ ...K }, F.v, G.fim); } else if (G.topo > 0) { quadroDe(F.d, F.g, G.topo); const de = { ...K }; if (G.entra > 0) { quadroDe(de, F.e, G.entra); K.el = mix(de.el, F.e.el, G.entra ** 4); } K.tz += 0.16 * escolha.passo; } else if (G.entra > 0) { quadroDe(F.d, F.e, G.entra); K.el = mix(F.d.el, F.e.el, G.entra ** 4); } else if (G.cima > 0) quadroDe(F.c, F.d, G.cima); else if (chao > 0) quadroDe(F.b, F.c, chao); else if (perto > 0) quadroDe(F.a, F.b, perto); else quadroDe({ ...cena, xc: 0.5 }, F.a, volta);
  const dist = vh / (2 * Math.tan((K.fov * Math.PI) / 360) * K.metro);
  Object.assign(r, { az: K.az, el: K.el + (1 - e) * (emPe ? -4 : 3), dist: dist * (1 + (1 - e) * 0.16), fov: K.fov, tx: 0, ty: K.ty, tz: K.tz, ox: 1 - 2 * K.xc, oy: (K.yc / vh) * 2 - 1, lock: 0, roll: rola });
  // no raio X o ponteiro gira um pouco o carro em volta da divisória: as linhas da frente e do fundo se separam
  palco.nudge.az = reduzido ? 0 : -ptr.x * 3 * perto * (1 - G.cima); r.fov += 7 * (pedal.v / 341) ** 1.4 * G.entra; palco.nudge.el = emPe || reduzido ? 0 : (0.6 + ptr.y) * 1.4 * perto * (1 - chao); palco.shake = reduzido ? 0 : 0.006 * forca.f + 0.0022 * (pedal.v / 341) * G.entra;
  // dentro do carro, o volante acompanha o ponteiro
  G.esterco = reduzido ? 0 : G.entra > 0 ? (-ptr.x * 0.055 + Math.sin(performance.now() * 0.013) * 0.0035 * (pedal.v / 341)) * G.entra : emPe ? 0 : (0.5 - linha.x) * 0.34 * (1 - volta); motor.carga(forca.carga); RAIO.uForca.value = forca.f; RAIO.uMeio.value = dist; RAIO.uTela.value.set(vw, ch); RAIO.uDpr.value = palco.renderer.getPixelRatio(); RAIO.uFonte.value.set(0, 0.2, 0.42); const dpr = RAIO.uDpr.value; vento.mede(vw, ch, dpr, emPe); cabine.mede(vw, ch, dpr); RAIO.uAlfa.value = 1 - 0.65 * suave(fase(chao, 0.1, 0.7)); if (emPe) RAIO.uTopo.value.set((ch - 118) * dpr, (ch - 50) * dpr); else RAIO.uTopo.value.set(1e6, 2e6);
  // cada mundo e o que o esconde. Lado 1 de um corte é sempre o lado escuro dele
  const lista = [], poeMundo = (mundo, ...tampa) => lista.push({ mundo, tampa }), { x } = linha, d = linha.deitada, L = linha.corte, some = d ? x <= 0 : x >= 1, cobre = d ? x >= 1 : x <= 0;
  if (G.tras && t <= 3 && (d ? frente >= x : frente <= x)) G.tras = false;
  if (!virou) { G.tras = false; if (!cobre) some ? poeMundo(CLARO) : poeMundo(CLARO, [L, 1]); if (!some) poeMundo(ESCURO, [L, -1]); }
  else if (!G.tras) {
    // sólido, raio X claro e raio X escuro, nessa ordem a partir do lado claro
    const q = d ? Math.max(frente, x) : Math.min(frente, x), junto = Math.abs(q - x) < 0.0008, Q = junto ? L : linha.em(q, 0);
    if (d ? q < 1 : q > 0) some ? poeMundo(CLARO) : poeMundo(CLARO, [Q, 1]); if (!junto && !some) poeMundo(RCLARO, [Q, -1], [L, 1]); if (!some) poeMundo(RESCURO, [L, -1]);
  } else if (G.meu > 0) {
    // da linha para a direita: a tinta nova, até onde ela já escorreu; a anterior; e, enquanto a rolagem ainda traz a primeira, a pintura do R26
    const dePe = (x) => ({ x, y: vh / 2, ang: 180 }), [qt, qs, fim] = bordas(L.x); poeMundo(CRUA, [L, -1]); let onde = G.vazio ? mix(L.x, fim, G.vazio) : L.x, de = G.vazio ? [dePe(onde), 1] : [L, 1];
    for (const [ate, i] of [[qt, pintura.cor], [qs, pintura.antes], [fim, 0]]) { if (ate - onde < 0.5 || onde > vw) continue; ate < vw ? poeMundo(PINTADA[i], de, [dePe(ate), -1]) : poeMundo(PINTADA[i], de); de = [dePe(ate), 1]; onde = ate; }
    pinta(qt, qs);
  } else if (G.cima > 0) { poeMundo(PILOTO, [L, 1]); poeMundo(MAQUINA, [L, -1]); } else {
    const Q = linha.em(frente, 0, 0, null), cheio = d ? frente <= 0 : frente >= 1, reto = Math.abs(linha.giro - (d ? 180 : 90)) < 0.01, chaoTela = { x: vw / 2, y: K.yc, ang: 90 };
    if (cheio) poeMundo(RETA, [L, 1]); else { poeMundo(RETA, [L, 1], [Q, 1]); poeMundo(RCLARO, [L, 1], [Q, -1]); }
    if (!reto) poeMundo(RESCURO, [L, -1]); if (G.sobe < 1) reto ? poeMundo(CURVA, [L, -1]) : poeMundo(CURVA, [L, -1], [chaoTela, -1]);
  }
  palco.render(lista);
}

// ---------------------------------------------------------------- partida
async function baixa(url, passo) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const total = +r.headers.get('content-length') || 1e6, partes = []; let n = 0;
  if (!r.body) return r.arrayBuffer(); const le = r.body.getReader(); for (;;) { const { done, value } = await le.read(); if (done) break; partes.push(value); n += value.length; passo(Math.min(1, n / total)); }
  return new Blob(partes).arrayBuffer();
}
// rolagem macia no computador; no toque, a do próprio aparelho
const lenis = reduzido || grosso ? null : new Lenis({ autoRaf: false, lerp: 0.09 }); lenis?.stop();
async function parte() {
  await document.fonts.load('800 100px Zalando', 'MEIOA').catch(() => 0); medeLetra(); mede(); linha.desenha(); await respira(); progresso(0.2);
  try {
    palco = new Stage($('#gl'), { maxDpr: grosso ? 1.75 : 2 }); const glb = await baixa('assets/model/r26.glb', (v) => progresso(0.2 + 0.25 * v));
    carro = await loadCar(glb); await carro.linhas(respira); motor = new Motor(); palco.scene.add(carro.root, motor.root); await respira(); vento = new Vento(carro.root); cabine = new Cabine(carro); prato = new Prato(); palco.scene.add(prato.mesh); await respira(); mede(); RESCURO.antes(); await respira();
    await palco.compile((p) => progresso(0.45 + 0.35 * p)); await palco.debut(respira); await quadro(); await afina();
  } catch (e) { console.warn('Sem 3D neste aparelho: a página segue com fotos.', e); await semPalco(); }
  som.prepara(); progresso(0.8); await quadro();
  // com a cortina ainda fechada, a cena já fica rodando
  requestAnimationFrame(anima); let fim; const pronto = new Promise((r) => (fim = r));
  $('#som').addEventListener('click', () => { som.silencia(!som.mudo); corpo.classList.toggle('mudo', som.mudo); $('#som').setAttribute('aria-pressed', som.mudo); if (!som.mudo) som.acorda(); });
  // quem chega ao convite pelo teclado ou pelo leitor de tela leva a página junto até o fim
  $('.convite').addEventListener('focusin', () => { const y = raiz.scrollHeight - innerHeight; if (!pronta || corpo.classList.contains('c-voce')) return; lenis ? lenis.scrollTo(y, { immediate: true }) : scrollTo(0, y); });
  const copia = $('.copia'), aviso = $('.aviso'); copia.addEventListener('click', async () => {
    const email = $('.fale').href.slice(7).split('?')[0], diz = copia.lastElementChild; try { await navigator.clipboard.writeText(email); diz.textContent = 'E-mail copiado'; } catch { diz.textContent = email; } // sem permissão para copiar, o endereço aparece escrito
    aviso.textContent = diz.textContent; copia.classList.add('copiou'); clearTimeout(copia.t); copia.t = setTimeout(() => { copia.classList.remove('copiou'); aviso.textContent = ''; }, 4000);
  });
  addEventListener('resize', () => { clearTimeout(mede.t); mede.t = setTimeout(mede, 60); });
  if (!grosso) addEventListener('pointermove', (e) => { ptr.ax = (e.clientX / vw) * 2 - 1; ptr.ay = (e.clientY / vh) * 2 - 1; });
  larga($('.fio'), reduzido, () => { cena.abrindo = performance.now(); }).then(fim); await pronto;
  corpo.classList.remove('carregando'); pronta = true; lenis?.start(); T = meta = ondeRola(); calma = true; roteiro(); convida();
}
// a linha se mexe sozinha uma vez, para contar que dá para arrastar
async function convida() { if (reduzido) return; await espera(900); for (const [x, ms] of [[0.43, 620], [0.56, 640], [0.5, 0]]) { if (linha.mexeu || T > 0.03 || corpo.classList.contains('pegando')) return; linha.vai(x); await espera(ms); } }
parte();
if (location.hostname === 'localhost') window.r26 = { get custo() { return cena.custo; }, monta, desenha, applyLook, get motor() { return motor; }, get T() { return T; }, get estado() { return { virou, frente, x: linha.x, guia: linha.guia, ...G }; }, forca, volante, pedal, escolha, pintura, bateria, get cabine() { return cabine; }, get vento() { return vento; }, G, som, F, RAIO, lenis, get palco() { return palco; }, get carro() { return carro; }, linha, cena, mede, pinta: (mundos) => { desenha(); window.r26.foto(mundos); }, foto: (mundos) => {  palco.render(mundos.map((m) => ({ mundo: { claro: CLARO, escuro: ESCURO, rclaro: RCLARO, rescuro: RESCURO, reta: RETA, curva: CURVA, piloto: PILOTO, maquina: MAQUINA, crua: CRUA, ...PINTADA }[m] }))); }, suja: () => (sujo = true), LOOKS, THREE };
