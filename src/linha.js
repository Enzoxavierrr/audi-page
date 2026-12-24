// A linha: um ponto na tela e uma inclinação. Dela saem o recorte dos dois mundos (HTML) e o corte do carro (3D).
const D2R = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export class Linha {
  constructor({ el, pega, area, reduzido, solta }) {
    Object.assign(this, { el, pega, area, reduzido }); this.x = this.alvo = 0.5; this.ang = 0; this.folga = 0; this.guia = null; this.deitada = false; this.giro = 0; this.pivo = null; this.desvio = 0; this.ativa = false; this.mexeu = false; this.aoSoltar = solta;
    // o fundo claro fica inteiro: o escuro passa por cima dele
    this.janelas = [['.mundo.escuro', 0], ['.frente.escuro', 0], ['.frente.claro', 1]].map(([q, claro]) => { const dentro = document.querySelector(q); return { dentro, fora: dentro.parentElement, claro }; }); this.ultimo = ''; this.#liga();
  }

  #liga() {
    let id = null, x0 = 0, a0 = 0; const { area, pega } = this;
    const desce = (e) => { if (!this.ativa || e.button) return; id = e.pointerId; x0 = e.clientX; a0 = this.alvo; e.currentTarget.setPointerCapture(id); document.body.classList.add('pegando'); };
    // arrasta de qualquer lugar da cena: a linha anda junto com o dedo, sem saltar até ele
    const move = (e) => { if (e.pointerId !== id) return; this.vai(a0 + (e.clientX - x0) / this.w); if (Math.abs(e.clientX - x0) > 6) this.#tocada(); };
    const sobe = (e) => { if (e.pointerId === id) { id = null; document.body.classList.remove('pegando'); } };
    for (const n of [area, pega]) { n.addEventListener('pointerdown', desce); n.addEventListener('pointermove', move); n.addEventListener('pointerup', sobe); n.addEventListener('pointercancel', sobe); }
    pega.addEventListener('keydown', (e) => { const d = { ArrowLeft: -0.04, ArrowRight: 0.04, ArrowDown: -0.04, ArrowUp: 0.04, PageDown: -0.2, PageUp: 0.2, Home: -1, End: 1 }[e.key]; if (!d || !this.ativa) return; e.preventDefault(); this.vai(this.alvo + d); this.#tocada(); });
  }
  #tocada() { if (this.mexeu) return; this.mexeu = true; document.body.classList.add('tocada'); }
  vai(x) { this.alvo = clamp(x, 0.03, 0.97); const p = Math.round(this.alvo * 100); this.pega.setAttribute('aria-valuenow', p); this.pega.setAttribute('aria-valuetext', `${p}% titânio, ${100 - p}% carbono`); }

  medidas(w, h, ch) { this.w = w; this.h = h; this.ch = ch; this.ultimo = ''; this.lado = 2 * Math.ceil(w + ch); document.documentElement.style.setProperty('--lw', w + 'px'); for (const j of this.janelas) j.fora.style.width = j.fora.style.height = this.lado + 'px'; this.rotulo = Math.max(...[...this.pega.querySelectorAll('em')].map((e) => e.offsetWidth)) + 30; }
  // de pé, x é a posição na largura; deitada, na altura (0 em cima). Só troca com ela fora da tela, então ninguém vê o giro
  deita(on) { if (on === this.deitada) return; this.deitada = on; this.x = on ? -0.04 : 1.04; this.ang = 0; this.ultimo = ''; }
  get fora() { return this.deitada ? this.x < 0.001 : this.x > 0.999; }
  // devolve se ainda está em movimento. `guia`: posição que a rolagem pede; sem ela, vale a de quem arrasta
  anda(dt) {
    const antes = this.x, alvo = this.guia ?? this.alvo; this.x += (alvo - this.x) * (this.reduzido ? 1 : 1 - Math.exp(-13 * dt)); if (Math.abs(alvo - this.x) < 0.0002) this.x = alvo;
    // ela tem peso: inclina para trás quando é puxada depressa
    const v = dt > 0 ? (this.x - antes) / dt : 0, inclina = this.reduzido ? 0 : clamp(v * 3.2, -5, 5); this.ang += (inclina - this.ang) * (1 - Math.exp(-9 * dt)); if (Math.abs(this.ang) < 0.004 && !inclina) this.ang = 0;
    return this.x !== antes || this.ang !== 0;
  }
  get corte() { return this.em(this.x); }
  // giro: quanto ela já rodou à vista de todos, em graus no sentido do relógio · pivo: altura do ponto em volta do qual ela roda
  // desvio: quanto ela anda de lado, sem mudar de inclinação, em px para o lado escuro
  em(x, ang = this.ang, giro = this.giro, pivo = this.pivo) {
    const p = this.deitada ? { x: this.w / 2, y: pivo ?? x * this.h, ang: ang - 90 + giro } : { x: x * this.w, y: pivo ?? this.h / 2, ang: ang + giro };
    if (this.desvio) { p.x += Math.cos(p.ang * D2R) * this.desvio; p.y += Math.sin(p.ang * D2R) * this.desvio; } return p;
  }

  desenha() {
    const { x, y, ang } = this.corte, chave = x.toFixed(2) + y.toFixed(2) + ang.toFixed(3); if (chave === this.ultimo) return; this.ultimo = chave;
    this.el.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${ang.toFixed(3)}deg)`;
    const perto = this.rotulo + this.folga; this.el.classList.toggle('longa', !!this.giro); this.el.classList.toggle('sem-esq', x < perto); this.el.classList.toggle('sem-dir', this.w - x < perto); // perto da borda ou de uma legenda o rótulo não cabe
    // a janela anda e gira com a linha; o conteúdo faz o caminho contrário e não sai do lugar
    const a = ang * D2R, c = Math.cos(a), s = Math.sin(a), L = this.lado, m = (...v) => `matrix(${v.map((n, i) => n.toFixed(i < 4 ? 8 : 3)).join(',')})`, alcance = [[0, 0], [this.w, 0], [0, this.ch], [this.w, this.ch]].map(([X, Y]) => (X - x) * c + (Y - y) * s);
    for (const j of this.janelas) {
      const some = j.claro ? Math.min(...alcance) >= 0 : Math.max(...alcance) <= 0; if (j.some !== some) { j.some = some; j.fora.style.visibility = some ? 'hidden' : ''; } if (some) continue;
      const o = j.claro ? -L : 0; j.fora.style.transform = m(c, s, -s, c, x + c * o + (s * L) / 2, y + s * o - (c * L) / 2); j.dentro.style.transform = m(c, -s, s, c, -o - c * x - s * y, L / 2 + s * x - c * y);
    }
  }
}
