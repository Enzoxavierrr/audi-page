// Iluminação de cada cena. Tudo é número, então qualquer cena vira outra por interpolação.
import * as THREE from 'three';
import { U } from './studio.js';

const NAMES = ['top', 'left', 'right', 'front', 'back', 'line'];
// luz: [potência, pos xyz, u xyz, v xyz, suavidade, r, g, b]
const L = (p, pos, u, v, soft = 0.1, c = [1, 1, 1]) => [p, ...pos, ...u, ...v, soft, ...c];

const BASE = {
  top: L(4.2, [0.35, 3.4, -0.2], [0.95, 0, 0], [0, 0, 3.1], 0.5),
  left: L(3.4, [-3.4, 2.1, 0], [0.1, 0.28, 0], [0, 0, 3.2], 0.16),
  right: L(3.4, [3.4, 2.1, 0], [-0.1, 0.28, 0], [0, 0, 3.2], 0.16),
  front: L(1.4, [0, 1.6, -6.5], [2.4, 0, 0], [0, 0.4, 0], 0.3),
  back: L(1.4, [0, 1.6, 6.5], [2.4, 0, 0], [0, 0.4, 0], 0.3),
  line: L(0, [0, 2.6, 0], [0.03, 0, 0], [0, 0, 4.5], 0.004),
  env: [0.75, 0.16, 0.5, 2.6], // difuso, especular, preenchimento das luzes, cabine
  floor: [0.95, 0.14, 2.4], // sombra, reflexo, altura do reflexo
};
const from = (o) => ({ ...BASE, ...o });
const off = (l) => [0, ...l.slice(1)];

export const LOOKS = {
  light: BASE,
  // abertura: o lado claro é um estúdio aberto; no escuro, só fios de luz desenham o carbono, e a linha vermelha também ilumina
  claro: from({ top: L(4.4, [0, 3.4, -0.9], [1.0, 0, 0], [0, 0, 2.6], 0.5), front: L(1.7, [0, 1.7, -6.5], [2.4, 0, 0], [0, 0.5, 0], 0.3), env: [0.8, 0.16, 0.5, 2.6], floor: [0.95, 0.12, 2.4] }),
  escuro: from({ top: L(7, [1.6, 3.0, -1.0], [0.6, 0, 0], [0, 0, 2.8], 0.3), left: off(BASE.left), right: L(11, [3.2, 1.3, -1.6], [0, 0.7, 0], [0, 0, 2.6], 0.25), front: L(4.2, [3.4, 1.9, -5.6], [1.2, 0, 0.6], [0, 0.7, 0], 0.4), back: L(9, [1.8, 2.6, 5], [2.2, 0, 0], [0, 0.35, 0], 0.2), line: L(8, [0, 2.4, -1.4], [0.02, 0, 0], [0, 0, 3.4], 0.006, [1, 0.09, 0]), env: [0.7, 0.2, 0.6, 1.2], floor: [0.95, 0.5, 1.7] }),
  claroCima: from({ top: L(3.4, [-1.9, 3.6, -0.6], [0.55, 0, -0.12], [0.6, 0, 3.0], 0.35), env: [0.85, 0.12, 0.5, 4.2], floor: [0.95, 0, 2.4] }),
  escuroCima: from({ top: L(8.5, [1.7, 3.4, -0.2], [0.5, 0, 0.1], [-0.5, 0, 3.2], 0.26), left: L(2.4, [-3.2, 1.6, 0], [0, 0.4, 0], [0, 0, 3.4], 0.2), right: L(9, [3.0, 1.6, 0], [0, 0.6, 0], [0, 0, 3.4], 0.22), front: off(BASE.front), back: off(BASE.back), line: L(7, [0, 2.6, 0], [0.02, 0, 0], [0, 0, 4.5], 0.006, [1, 0.09, 0]), env: [0.8, 0.22, 0.6, 2.4], floor: [0.95, 0, 1.7] }),
  // o carro visto do chão, um pouco por trás: a luz entra pela traseira e a linha acesa pinta o assoalho de vermelho
  reta: from({ top: L(4.6, [0, 3.4, 0.4], [1.0, 0, 0], [0, 0, 2.8], 0.5), right: L(3.2, [3.4, 1.7, 0.8], [-0.1, 0.42, 0], [0, 0, 3.2], 0.24), back: L(3.6, [1.8, 1.7, 6], [2.6, 0, 0], [0, 0.7, 0], 0.4), line: L(0.14, [0, 0.01, 0], [1.1, 0, 0], [0, 0, 2.9], 0.3, [1, 0.12, 0.01]), env: [0.85, 0.18, 0.55, 2.6], floor: [0.95, 0, 2.4] }),
  curva: from({ top: L(6.5, [1.4, 3.0, 0.4], [0.6, 0, 0], [0, 0, 2.8], 0.3), left: off(BASE.left), right: L(8, [3.4, 1.5, 0.6], [0, 0.42, 0], [0, 0, 2.7], 0.24), front: off(BASE.front), back: L(7.5, [2.4, 2.0, 5.6], [2.4, 0, 0], [0, 0.45, 0], 0.26), line: L(0.8, [0, 0.01, 0], [1.1, 0, 0], [0, 0, 2.9], 0.3, [1, 0.12, 0.01]), env: [0.75, 0.2, 0.6, 1.4], floor: [0, 0, 1.7] }),
  // dentro do cockpit: dia de um lado, noite do outro.
  cabClara: from({ top: L(5, [0, 3.2, -0.6], [1.6, 0, 0], [0, 0, 2], 0.5), left: L(6, [-2, 1.5, -0.4], [0, 0.5, 0], [0, 0, 1.4], 0.3), right: off(BASE.right), front: L(3, [0, 1.8, -5], [2.4, 0, 0], [0, 0.6, 0], 0.3), back: L(20, [-0.3, 1.5, 0.9], [0.7, 0, 0], [0, 0.35, 0.2], 0.4), line: off(BASE.line), env: [3.2, 0.4, 0.6, 4], floor: [0, 0, 2] }),
  cabEscura: from({ top: L(3, [0.6, 2.6, -0.8], [0.4, 0, 0], [0, 0, 1.6], 0.3), left: off(BASE.left), right: L(9, [2, 1.3, -0.6], [0, 0.4, 0], [0, 0, 1.6], 0.2), front: off(BASE.front), back: L(11, [0.3, 1.5, 0.9], [0.5, 0, 0], [0, 0.3, 0.2], 0.4), line: off(BASE.line), env: [1.6, 0.25, 0.6, 3], floor: [0, 0, 2] }),
  // os dois carros de cima, na diagonal: titânio sob uma luz só, larga; no carbono, dois fios de luz nos lados e a linha acesa na espinha
  duplaClara: from({ top: L(4.6, [-0.9, 3.6, -0.4], [1.0, 0, 0], [0, 0, 3.2], 0.5), front: L(3.4, [0, 2.6, -5.6], [2.4, 0, 0], [0, 1.1, 0.6], 0.4), env: [1.0, 0.14, 0.55, 4.2], floor: [0.95, 0, 2.4] }),
  duplaEscura: from({ top: L(10, [-1.6, 3.4, -0.2], [0.4, 0, 0], [0, 0, 3.2], 0.3), left: L(13, [-3.0, 1.4, 0], [0, 0.5, 0], [0, 0, 3.4], 0.2), right: L(13, [3.0, 1.4, 0], [0, 0.5, 0], [0, 0, 3.4], 0.2), front: off(BASE.front), back: off(BASE.back), line: L(10, [0, 2.6, 0], [0.04, 0, 0], [0, 0, 4.5], 0.009, [1, 0.09, 0]), env: [1.5, 0.45, 0.8, 3], floor: [0.95, 0, 1.7] }),
  // na plataforma, em três quartos: uma faixa estreita no teto e uma parede acesa de cada lado, para a tinta ter brilho de qualquer ângulo
  meuClara: from({ top: L(7, [0.3, 3.4, 0], [0.34, 0, 0.1], [-0.7, 0, 2.6], 0.4), left: L(3.2, [-3.6, 1.8, 0.6], [0.1, 0.5, 0], [0, 0, 3.0], 0.25), right: L(5, [3.8, 1.5, 1.2], [-0.1, 0.55, 0], [0.4, 0, 2.6], 0.25), front: L(1.7, [1.2, 1.7, -6], [2.6, 0, 0.6], [0, 0.7, 0], 0.7), env: [1.05, 0.16, 0.55, 2.6], floor: [0.95, 0, 2.4] }),
  meuEscura: from({ top: L(8, [-0.2, 3.2, 0.4], [0.35, 0, 0.1], [-0.4, 0, 2.6], 0.26), left: L(4, [-3.4, 1.6, 0], [0, 0.4, 0], [0, 0, 3], 0.2), right: L(12, [3.6, 1.2, 1.4], [0, 0.6, 0], [0.3, 0, 2.4], 0.22), front: off(BASE.front), back: L(9, [2.4, 2.2, 5], [2, 0, -0.6], [0, 0.35, 0], 0.2), line: L(7, [0.4, 2.4, 0], [0.02, 0, 0], [0, 0, 3.4], 0.006, [1, 0.09, 0]), env: [1.1, 0.3, 0.7, 1.6], floor: [0.95, 0, 1.7] }),
  // visto de cima: a luz principal desliza para o lado e vira um corte diagonal na pintura
  sky: from({ top: L(3.4, [1.9, 3.6, -0.6], [0.55, 0, 0.12], [-0.6, 0, 3.0], 0.35), left: L(2.6, [-3.6, 1.4, 0], [0.1, 0.3, 0], [0, 0, 3.2], 0.2), right: L(2.6, [3.6, 1.4, 0], [-0.1, 0.3, 0], [0, 0, 3.2], 0.2), env: [0.85, 0.12, 0.5, 4.2], floor: [0.95, 0, 2.4] }),
  // uma única linha de luz sobre o carro
  line: from({ top: off(BASE.top), left: off(BASE.left), right: off(BASE.right), front: off(BASE.front), back: off(BASE.back), line: L(34, [0, 2.6, 0], [0.032, 0, 0], [0, 0, 4.5], 0.004), env: [0.035, 0.014, 0.5, 1], floor: [0.95, 0.42, 1.6] }),
  black: from({ top: off(BASE.top), left: off(BASE.left), right: off(BASE.right), front: off(BASE.front), back: off(BASE.back), env: [0, 0, 0.5, 1], floor: [0.95, 0, 1.6] }),
  cockpit: from({
    top: L(9, [-0.3, 2.1, -0.5], [0.35, 0, 0], [0, 0, 0.3], 0.26), left: L(2, [-1.9, 1.5, -0.3], [0, 0.05, 0], [0, 0, 1.2], 0.03), right: L(2.2, [1.9, 1.7, -0.4], [0, 0.07, 0], [0, 0, 1.2], 0.04, [1, 0.93, 0.85]),
    front: L(1.2, [0, 1.9, -3.8], [1.6, 0, 0], [0, 0.16, 0], 0.2), back: off(BASE.back), line: L(10, [0.1, 2.3, 0.4], [0.03, 0, 0], [0, 0, 2.6], 0.01), env: [0.13, 0.05, 0.9, 2.4], floor: [0.95, 0, 1.6],
  }),
  tunnel: from({ top: L(1.5, [0, 3.2, -0.4], [0.32, 0, 0], [0, 0, 3.4], 0.18), left: L(1.1, [-3.2, 1.1, 0], [0, 0.05, 0], [0, 0, 3.6], 0.06), right: L(1.1, [3.2, 1.1, 0], [0, 0.05, 0], [0, 0, 3.6], 0.06), front: L(0.9, [0, 1.2, -6], [1.6, 0, 0], [0, 0.12, 0], 0.2), back: off(BASE.back), line: L(16, [0, 2.6, 0], [0.03, 0, 0], [0, 0, 4.5], 0.004), env: [0.13, 0.05, 0.6, 1.2], floor: [0.95, 0.34, 1.6] }),
  // de frente: o capô ganha um degradê largo, as laterais um fio
  face: from({ top: L(1.5, [0, 3.0, -1.7], [0.95, 0, 0], [0, 0, 1.1], 0.42), left: L(1.8, [-2.7, 0.9, -1.6], [0, 0.42, 0], [0, 0, 1.5], 0.2), right: L(1.8, [2.7, 0.9, -1.6], [0, 0.42, 0], [0, 0, 1.5], 0.2), front: off(BASE.front), back: off(BASE.back), line: L(16, [0, 2.6, 0], [0.03, 0, 0], [0, 0, 4.5], 0.004), env: [0.13, 0.05, 0.6, 1.2], floor: [0.95, 0.34, 1.6] }),
  // mundo colorido: luz dura de cima, laterais finas
  color: from({ top: L(4.6, [-0.7, 3.3, -0.2], [0.7, 0, 0], [0.25, 0, 3.1], 0.34), left: L(4.2, [-3.3, 1.9, 0], [0.08, 0.2, 0], [0, 0, 3.2], 0.1), right: L(4.2, [3.3, 1.9, 0], [-0.08, 0.2, 0], [0, 0, 3.2], 0.1), env: [0.7, 0.1, 0.5, 3], floor: [0.9, 0.16, 2.2] }),
};

const out = {};
export function applyLook(a, b, t, stage, ptr) {
  const A = LOOKS[a], B = LOOKS[b];
  for (const n of NAMES) {
    const x = A[n], y = B[n], l = stage.lights[n], o = (out[n] ||= new Array(14));
    // luz apagada não viaja: assume a posição da outra ponta
    const onlyB = x[0] === 0 && y[0] > 0, onlyA = y[0] === 0 && x[0] > 0;
    for (let i = 0; i < x.length; i++) o[i] = i === 0 ? x[0] + (y[0] - x[0]) * t : onlyB ? y[i] : onlyA ? x[i] : x[i] + (y[i] - x[i]) * t;
    l.power = o[0]; l.pos.set(o[1], o[2], o[3]); l.u.set(o[4], o[5], o[6]); l.v.set(o[7], o[8], o[9]); U.uLS.value[l.i] = o[10]; l.color.setRGB(o[11], o[12], o[13]);
  }
  const m = (k, i) => A[k][i] + (B[k][i] - A[k][i]) * t;
  U.uEnvDiff.value = m('env', 0); U.uEnvSpec.value = m('env', 1); U.uFill.value = m('env', 2); U.uCabinFill.value = m('env', 3);
  stage.floor.shadow = m('floor', 0); stage.floor.reflect = m('floor', 1); stage.floor.fade = m('floor', 2);
  // o ponteiro empurra as luzes: os reflexos deslizam na pintura
  stage.lights.top.pos.x += ptr.x * 0.55; stage.lights.line.pos.x += ptr.x * 1.5; stage.lights.left.pos.y -= ptr.y * 0.25; stage.lights.right.pos.y -= ptr.y * 0.25;
}
