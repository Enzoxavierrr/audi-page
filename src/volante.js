// O volante do reflexo. -1 tudo para a esquerda, 0 reto, 1 tudo para a direita. Parado, ele descansa numa curva para a esquerda,
// que é a pose em que as asas aparecem melhor; quem arrasta manda, e ao soltar ele volta sozinho.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), DESCANSO = -0.62;

export class Volante {
  constructor({ el, area, som, reduzido }) {
    Object.assign(this, { el, area, som, reduzido }); this.v = 0; this.alvo = DESCANSO; this.segura = false; this.fixo = false; this.viva = false; this.tempo = 0; this.vento = 0;
    this.roda = el.querySelector('svg'); this.esq = el.querySelector('.esq'); this.dir = el.querySelector('.dir'); this.#liga();
  }
  #liga() {
    let id = null, x0 = 0, v0 = 0; const { el, area } = this;
    const desce = (e) => { if (!this.viva || e.button) return; id = e.pointerId; x0 = e.clientX; v0 = this.v; this.segura = true; this.fixo = false; this.alvo = v0; e.currentTarget.setPointerCapture(id); el.classList.add('segura'); this.som.acorda(); };
    // meia tela de computador, ou quase a largura toda do celular, leva o volante de um lado ao outro
    const move = (e) => { if (e.pointerId !== id) return; const d = e.clientX - x0; this.alvo = clamp(v0 + d / Math.min(420, innerWidth * 0.42), -1, 1); if (Math.abs(d) > 6) this.tocado = true; };
    const solta = (e) => { if (e && e.pointerId !== id) return; id = null; this.segura = false; el.classList.remove('segura'); };
    for (const n of [area, el]) { n.addEventListener('pointerdown', desce); n.addEventListener('pointermove', move); for (const f of ['pointerup', 'pointercancel', 'lostpointercapture']) n.addEventListener(f, solta); }
    this.solta = () => solta();
    el.addEventListener('keydown', (e) => { const d = { ArrowLeft: -0.2, ArrowDown: -0.2, ArrowRight: 0.2, ArrowUp: 0.2 }[e.key], f = { Home: -1, End: 1 }[e.key]; if (!this.viva || (d === undefined && f === undefined)) return; e.preventDefault(); this.fixo = this.tocado = true; this.alvo = f ?? clamp(Math.round((this.alvo + d) * 10) / 10, -1, 1); this.som.acorda(); });
  }
  // quanto a asa fecha: um toque no volante já basta, como no carro de verdade
  get fecha() { const x = clamp((Math.abs(this.v) - 0.07) / 0.26, 0, 1); return x * x * (3 - 2 * x); }
  // devolve se ainda está em movimento
  anda(dt, viva) {
    if (this.viva && !viva) { this.solta(); this.fixo = false; } this.viva = viva; this.tempo += dt; const antes = this.v;
    if (!this.segura && !this.fixo) this.alvo = viva ? DESCANSO + (this.reduzido ? 0 : Math.sin(this.tempo * 0.7) * 0.09) : 0;
    this.v += (this.alvo - this.v) * (this.reduzido ? 1 : 1 - Math.exp(-(this.segura || this.fixo ? 9 : 2.6) * dt)); if (Math.abs(this.alvo - this.v) < 0.0005) this.v = this.alvo;
    const sopra = this.segura ? 0.25 + 0.75 * Math.abs(this.v) : 0; this.vento += (sopra - this.vento) * (1 - Math.exp(-(sopra > this.vento ? 7 : 3) * dt)); this.som.vento = this.vento < 0.002 ? 0 : this.vento; this.som.lado = this.v;
    const reto = this.fecha < 0.5, diz = this.tocado ? (reto ? ['Reto', 'asas abertas'] : [this.v < 0 ? 'Esquerda' : 'Direita', 'asas fechadas']) : ['Arraste', 'para virar'];
    if (this.esq.textContent !== diz[0]) this.esq.textContent = diz[0]; if (this.dir.textContent !== diz[1]) this.dir.textContent = diz[1];
    if (viva) { this.roda.style.transform = `rotate(${(this.v * 80).toFixed(1)}deg)`; const n = Math.round(this.v * 100); if (n !== this.dito) { this.dito = n; this.el.setAttribute('aria-valuenow', n); this.el.setAttribute('aria-valuetext', reto ? 'Reto, asas abertas' : `Curva para a ${n < 0 ? 'esquerda' : 'direita'}, asas fechadas`); } }
    return this.v !== antes;
  }
}
