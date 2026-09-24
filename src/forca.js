// O botão da força elétrica. A bateria guarda 4 MJ e o motor elétrico gasta 350 kW: cheia, ela dura 11,4 segundos, e é esse o tempo aqui.
export const DURA = 4000 / 350;
const RECARGA = 5, mira = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export class Forca {
  constructor({ botao, som, reduzido }) {
    Object.assign(this, { botao, som, reduzido }); this.f = 0; this.carga = 1; this.vel = 0; this.rpm = 0; this.marcha = 3; this.giro = 0; this.segura = false; this.vazia = false; this.viva = false; this.nivel = 0;
    this.esq = botao.querySelector('.esq'); this.dir = botao.querySelector('.dir'); this.#liga();
  }
  #liga() {
    const b = this.botao, aperta = () => { if (!this.viva) return; this.segura = true; this.som.acorda(); b.classList.add('segura'); }, solta = () => { this.segura = false; b.classList.remove('segura'); };
    b.addEventListener('pointerdown', (e) => { if (e.button) return; b.setPointerCapture(e.pointerId); aperta(); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(n, solta);
    b.addEventListener('keydown', (e) => { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); if (!e.repeat) aperta(); }); b.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') solta(); });
    b.addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('blur', solta); this.solta = solta;
    // no celular o som só é liberado quando o dedo sai da tela. Qualquer toque na página, mesmo em outra cena, já deixa pronto
    for (const n of ['pointerup', 'touchend', 'keyup']) addEventListener(n, () => this.som.acorda(), { passive: true });
  }
  // devolve se algo ainda muda na tela
  anda(dt, viva) {
    if (this.viva && !viva) this.solta(); this.viva = viva; const sai = this.segura && !this.vazia, antes = this.f + this.carga;
    this.f = mira(this.f, +sai, sai ? 9 : 6, dt); if (this.f < 0.002 && !sai) this.f = 0;
    if (sai) { this.carga = Math.max(0, this.carga - dt / DURA); if (!this.carga) this.vazia = true; } else if (!this.segura) { this.vazia = false; this.carga = Math.min(1, this.carga + dt / RECARGA); }
    this.vel = mira(this.vel, +sai, sai ? 0.32 : 0.9, dt); if (this.vel < 0.002) this.vel = 0;
    // o giro sobe e cai a cada marcha; o elétrico não tem degrau
    if (sai) { if (this.rpm < 6000) { this.rpm = 7600; this.marcha = 3; } this.rpm += (4200 / (this.marcha - 1.4)) * dt; if (this.rpm > 11900 && this.marcha < 8) { this.marcha++; this.rpm *= 0.83; } this.rpm = Math.min(12000, this.rpm); } else this.rpm = mira(this.rpm, 0, 1.6, dt);
    this.nivel = mira(this.nivel, +(this.segura && !this.vazia), sai ? 14 : 3.2, dt); this.som.anda({ rpm: this.rpm, carga: sai ? 1 : 0, vel: this.vel, eletrico: this.f, nivel: this.nivel });
    const diz = this.vazia ? ['Acabou', 'pode soltar'] : sai ? ['750 kW', `${Math.ceil(this.carga * 100)}%`] : ['Segure', 'para acelerar']; if (diz[0] !== this.esq.textContent) this.esq.textContent = diz[0]; if (diz[1] !== this.dir.textContent) { this.dir.textContent = diz[1]; this.dir.classList.toggle('conta', diz[1].endsWith('%')); }
    return this.f > 0 || this.vel > 0 || this.f + this.carga !== antes;
  }
}
