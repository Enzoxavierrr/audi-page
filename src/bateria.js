// O rodapé: uma bateria da largura da tela. Cada passagem entre cenas gasta, cada parada recarrega, e a página termina com metade.
// A outra metade é de quem visita: ela enche quando a pessoa chega ao convite
const PONTOS = [[0, 1], [1.9, 0.45], [3, 0.72], [4.1, 0.34], [5.5, 0.86], [7.3, 0.24], [8.6, 0.66], [9.7, 0.3], [11.6, 0.9], [13.2, 0.36], [14.7, 0.82], [16, 0.5]];
export const carga = (t) => { const i = PONTOS.findIndex(([x]) => x > t); if (i < 0) return PONTOS.at(-1)[1]; if (!i) return 1; const [a, p] = PONTOS[i - 1], [b, q] = PONTOS[i], k = (t - a) / (b - a); return p + (q - p) * k * k * (3 - 2 * k); };

export class Bateria {
  constructor({ niveis, convite, reduzido }) {
    Object.assign(this, { niveis, reduzido }); this.v = 0; this.cheia = false;
    // chegar perto do convite, com o mouse, o dedo ou o teclado, completa a carga
    for (const n of convite) { for (const e of ['pointerenter', 'pointerdown', 'focus']) n.addEventListener(e, () => (this.cheia = true)); for (const e of ['pointerleave', 'pointercancel', 'blur']) n.addEventListener(e, () => (this.cheia = n.matches(':hover') || (document.activeElement === n && n.matches(':focus-visible')))); }
  }
  // `eletrico`: quanto resta no motor elétrico da cena da força. Segurar o botão lá gasta aqui também
  anda(dt, t, noFim, eletrico) {
    const alvo = noFim && this.cheia ? 1 : carga(t) * eletrico, d = alvo - this.v; if (!d) return; this.v = this.reduzido || Math.abs(d) < 0.0006 ? alvo : this.v + d * (1 - Math.exp(-(noFim ? 5.5 : 9) * dt));
    for (const n of this.niveis) n.style.transform = `scaleX(${this.v.toFixed(4)})`;
  }
}
