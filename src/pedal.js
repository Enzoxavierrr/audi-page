// O pedal. De um lado o carro (velocidade, marcha, giro, bateria), do outro o piloto (batimentos): segurar leva os dois ao limite.
const mira = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// velocidade no corte de giro de cada marcha, em km/h
const FIM = [0, 88, 130, 168, 206, 244, 282, 318, 352], CORTE = 11900, LENTA = 4200, CALMO = 64, LIMITE = 180;

export class Pedal {
  constructor({ botao, area, som, reduzido }) {
    Object.assign(this, { botao, area, som, reduzido }); this.v = 0; this.marcha = 0; this.rpm = 0; this.bpm = CALMO; this.bateria = 1; this.f = 0; this.nivel = 0; this.batida = 0; this.peito = 0; this.fase = 0; this.troca = 0; this.segura = false; this.viva = false; this.saida = { rpm: 0, carga: 0, vel: 0, eletrico: 0, nivel: 0 };
    this.esq = botao.querySelector('.esq'); this.dir = botao.querySelector('.dir'); this.#liga();
  }
  #liga() {
    let tecla = false; const b = this.botao, aperta = () => { if (!this.viva) return; this.segura = true; this.som.acorda(); b.classList.add('segura'); }, solta = () => { this.segura = tecla = false; b.classList.remove('segura'); }; this.solta = solta;
    // vale apertar em qualquer lugar da cena. No celular, se o dedo começar a rolar a página, o próprio aparelho solta o pedal
    for (const n of [b, this.area]) { n.addEventListener('pointerdown', (e) => { if (e.button) return; if (n === b) b.setPointerCapture(e.pointerId); aperta(); }); for (const f of ['pointerup', 'pointercancel', 'lostpointercapture']) n.addEventListener(f, solta); n.addEventListener('contextmenu', (e) => { if (this.viva) e.preventDefault(); }); }
    addEventListener('pointerup', solta); addEventListener('blur', solta); b.addEventListener('blur', () => { if (tecla) solta(); });
    b.addEventListener('keydown', (e) => { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); if (!e.repeat) { tecla = true; aperta(); } }); b.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') solta(); });
  }
  get correndo() { return this.segura || this.v > 12; }
  // devolve se algo ainda muda na tela
  anda(dt, viva) {
    if (this.viva && !viva) this.solta(); this.viva = viva; const pisa = this.segura; this.f = mira(this.f, +pisa, pisa ? 9 : 6, dt); if (this.f < 0.002 && !pisa) this.f = 0;
    this.troca = Math.max(0, this.troca - dt); if (pisa) { if (!this.marcha) this.marcha = 1; if (!this.troca) this.v += 46 * (1 - (this.v / 352) ** 1.55) * dt; if (this.v > FIM[this.marcha] * 0.985 && this.marcha < 8) { this.marcha++; this.troca = 0.05; } this.v = Math.min(341, this.v); }
    else { this.v = Math.max(0, this.v - (viva ? 95 : 400) * dt); while (this.marcha > 1 && this.v < FIM[this.marcha - 1] * 0.62) this.marcha--; if (!this.v) this.marcha = 0; }
    const liga = viva ? 1 : 0, alvo = this.marcha ? Math.max(pisa ? 7600 : LENTA, (this.v / FIM[this.marcha]) * CORTE) : LENTA * liga; this.rpm = mira(this.rpm, alvo, 22, dt); if (this.rpm < 5) this.rpm = 0;
    this.bpm = mira(this.bpm, pisa ? LIMITE + 4 : CALMO, pisa ? 0.3 : viva ? 0.22 : 2, dt); if (pisa) this.bpm = Math.min(LIMITE, this.bpm); this.bateria = clamp(this.bateria + (pisa ? -dt / 11.43 : dt / 5), 0, 1);
    // tum-tum: duas batidas por ciclo, a segunda mais fraca. Soltou, o motor cala e sobra o coração desacelerando
    this.peito = mira(this.peito, +(viva && (pisa || (this.peito > 0.01 && this.bpm > 82))), pisa ? 5 : 1.6, dt); if (this.peito < 0.004 && !pisa) this.peito = 0;
    if (this.peito) { this.fase = (this.fase + (dt * this.bpm) / 60) % 1; const t = this.fase; this.batida = Math.exp(-t * 11) + (t > 0.24 ? 0.55 * Math.exp((0.24 - t) * 13) : 0); } else this.batida = this.fase = 0; this.som.peito = this.peito * 0.9; this.som.batida = this.batida;
    this.nivel = mira(this.nivel, +pisa, pisa ? 14 : 2.4, dt); Object.assign(this.saida, { rpm: this.rpm, carga: pisa ? 1 : 0, vel: this.v / 341, eletrico: this.f * (this.bateria > 0 ? 1 : 0.15), nivel: this.nivel });
    const diz = pisa ? ['Marcha', String(this.marcha)] : ['Segure', 'para acelerar']; if (diz[0] !== this.esq.textContent) this.esq.textContent = diz[0]; if (diz[1] !== this.dir.textContent) this.dir.textContent = diz[1];
    return pisa || this.v > 0 || this.f > 0 || Math.abs(this.rpm - alvo) > 4;
  }
}
