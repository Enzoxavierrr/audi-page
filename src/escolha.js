// Dois pilotos, um carro. Tocar num lado empurra a linha para fora do carro, que vira inteiro o daquele piloto. Tocar de novo devolve ao meio.
// c: 1 Brasil, -1 Alemanha, 0 meio a meio · s: onde a linha está, com o peso dela
const DITO = { 0: ['Meio a meio', 'Escolha', 'um lado'], 1: ['Gabriel Bortoleto, Brasil, 15 pontos', 'Voltar', 'ao meio'], '-1': ['Nico Hülkenberg, Alemanha, 14 pontos', 'Voltar', 'ao meio'] }, CONTA = 0.95, RONCO = 1.5;

export class Escolha {
  constructor({ el, area, som, reduzido, lado }) {
    Object.assign(this, { el, area, som, reduzido, lado }); this.c = 0; this.s = 0; this.vs = 0; this.paira = 0; this.tempo = 9; this.viva = false; this.saida = { rpm: 0, carga: 0, vel: 0, eletrico: 0, nivel: 0 };
    this.esq = el.querySelector('.esq'); this.dir = el.querySelector('.dir'); this.metade = el.querySelector('g path'); this.pontos = { 1: '.claro', '-1': '.escuro' };
    for (const k in this.pontos) { const p = document.querySelector(`${this.pontos[k]} .pontos`); this.pontos[k] = { n: +p.dataset.n, b: p.querySelector('b'), i: [...p.querySelectorAll('i')], visto: -1 }; }
    this.#liga();
  }
  #liga() {
    const { el, area } = this, vai = (c) => this.vai(c === this.c ? 0 : c);
    area.addEventListener('click', (e) => { if (this.viva) vai(this.lado(e.clientX, e.clientY)); });
    // com o mouse, a linha já se inclina para dar espaço ao lado apontado
    area.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') this.paira = this.lado(e.clientX, e.clientY); }); area.addEventListener('pointerleave', () => { this.paira = 0; });
    el.addEventListener('click', (e) => { if (!this.viva) return; const r = el.querySelector('svg').getBoundingClientRect(); this.c ? this.vai(0) : this.vai(e.clientX > r.left + r.width / 2 ? 1 : -1); });
    el.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key], f = { Home: -1, End: 1, Escape: 0 }[e.key]; if (!this.viva || (d === undefined && f === undefined)) return; e.preventDefault(); this.vai(f ?? Math.max(-1, Math.min(1, this.c + d))); });
  }
  vai(c, calado = false) {
    if (c === this.c) return; this.c = c; if (!calado) this.som.acorda(); this.tempo = c && !this.reduzido && !calado ? 0 : 9; const [voz, a, b] = DITO[c], corpo = document.body.classList; corpo.toggle('e-brasil', c > 0); corpo.toggle('e-alemanha', c < 0);
    this.esq.textContent = a; this.dir.textContent = b; this.el.setAttribute('aria-valuenow', c); this.el.setAttribute('aria-valuetext', voz);
  }
  // arranque: o carro escolhido ronca e dá um passo à frente
  get passo() { const t = this.tempo / RONCO; return t < 1 ? Math.sin(Math.PI * Math.min(1, t * 1.02) ** 0.6) : 0; }
  // devolve se algo ainda se mexe
  anda(dt, viva) {
    this.viva = viva; if (!viva) { this.paira = 0; if (this.c) this.vai(0, true); } const antes = this.s, alvo = this.c || this.paira * 0.09;
    if (this.reduzido) { this.s = alvo; this.vs = 0; } else for (let i = 0; i < 2; i++) { const h = dt / 2; this.vs += ((alvo - this.s) * 95 - this.vs * 15.5) * h; this.s += this.vs * h; } if (Math.abs(alvo - this.s) < 0.0004 && Math.abs(this.vs) < 0.004) { this.s = alvo; this.vs = 0; }
    const ronca = this.tempo < RONCO; if (this.tempo < 9) this.tempo += dt; const t = this.tempo / RONCO, sobe = Math.min(1, t / 0.42);
    Object.assign(this.saida, { rpm: ronca ? (t < 0.42 ? 5200 + 5900 * sobe : 11100 - 5600 * (t - 0.42)) : 0, carga: t < 0.42 ? 1 : 0, vel: ronca ? 0.32 * sobe * (1 - 0.6 * Math.max(0, t - 0.42)) : 0, eletrico: t < 0.5 ? 0.8 : 0, nivel: ronca ? 0.8 * Math.min(1, t / 0.06) * Math.min(1, (1 - t) / 0.5) : 0 });
    for (const k in this.pontos) { const p = this.pontos[k], x = Math.min(1, this.tempo / CONTA), n = +k === this.c ? Math.round(p.n * (1 - (1 - x) ** 2)) : p.n; if (n !== p.visto) { p.visto = n; p.b.textContent = n; p.i.forEach((e, j) => e.classList.toggle('on', j < n)); } }
    if (antes !== this.s || this.desenhou === undefined) { this.desenhou = true; this.metade.setAttribute('transform', `translate(${(-13.4 * this.s).toFixed(2)} ${(20 * this.s).toFixed(2)})`); }
    return antes !== this.s || ronca;
  }
}
