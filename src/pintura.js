// Meio seu. Três gestos: arrastar a linha pinta o carbono, arrastar o carro o gira na plataforma, e a lata escolhe a tinta.
// As cores são da própria Audi, que batiza muitas delas com nomes de pistas
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), V = Math.PI * 2;
// corpo: a lataria · vivo: faixas dos pneus e argolas sobre o preto · bico: número e argolas sobre a tinta · fundo: a parede atrás do carro
export const TINTAS = [
  { nome: 'Titânio', de: 'a cor do R26', lata: '#d9d6d1' },
  { nome: 'Azul Nogaro', de: 'pista na França', corpo: '#1246b4', vivo: '#3f7dff', bico: '#ece8e2', fundo: '#4f86ee', lata: '#2a66e0' },
  { nome: 'Amarelo Imola', de: 'pista na Itália', corpo: '#f4b400', vivo: '#ffc21a', bico: '#141312', fundo: '#f7c93a', lata: '#f6bd12' },
  { nome: 'Verde Kyalami', de: 'pista na África do Sul', corpo: '#58a818', vivo: '#83d63c', bico: '#141312', fundo: '#90cc5c', lata: '#6cbb2b' },
  { nome: 'Verde Goodwood', de: 'pista na Inglaterra', corpo: '#0d4a35', vivo: '#4fa584', bico: '#ece8e2', fundo: '#719f8b', lata: '#1f6a50' },
  { nome: 'Cinza Suzuka', de: 'pista no Japão', corpo: '#d6d7d4', vivo: '#ece8e2', bico: '#141312', fundo: '#f1f0ec', lata: '#f4f3ef' },
];

export class Pintura {
  constructor({ area, pincel, roda, lata, som, reduzido }) {
    Object.assign(this, { area, pincel, roda, lata, som, reduzido }); this.x = this.alvo = 0.5; this.ang = 0; this.va = 0; this.vai = null; this.cor = this.antes = 1; this.q = 1; this.fila = null; this.spray = 0; this.viva = false; this.modo = null; this.w = innerWidth; this.metro = 200; this.todo = 0.14; this.beira = 0.03;
    this.agulha = roda.querySelector('g'); this.nomes = [...document.querySelectorAll('.tom')]; this.#latas(); this.#liga(); this.#diz();
  }
  // a alça nunca encosta na beirada: ali, no celular, o arrasto é o gesto de voltar do próprio aparelho
  medidas({ w, metro, todo }) { this.beira = Math.max(0.03, 27 / w); Object.assign(this, { w, metro, todo: Math.max(todo, this.beira + 0.006) }); this.alvo = this.#cabe(this.alvo); }
  #cabe(x) { return clamp(x, this.beira, 1 - this.beira); }
  #latas() {
    TINTAS.forEach((t, i) => { const l = document.createElement('label'); l.style.setProperty('--lata', t.lata); l.innerHTML = `<input type="radio" name="tinta" value="${i}"${i === this.cor ? ' checked' : ''}><i></i><span class="sr">${t.nome}</span>`; this.lata.append(l); });
    this.lata.addEventListener('change', (e) => { this.som.acorda(); this.escolhe(+e.target.value); });
  }
  #liga() {
    const { area, pincel, roda } = this; let id = null, x0 = 0, v0 = 0, ult = 0, tu = 0;
    const perto = (e) => Math.abs(e.clientX - this.x * this.w) < (e.pointerType === 'mouse' ? 20 : 34);
    const desce = (e, modo) => { if (!this.viva || e.button || id !== null || (this.fixo && modo === 'gira')) return; id = e.pointerId; this.modo = modo; x0 = ult = e.clientX; tu = e.timeStamp; this.va = 0; this.vai = null; v0 = modo === 'pinta' ? this.alvo : this.ang; e.currentTarget.setPointerCapture(id); document.body.classList.add(modo); this.som.acorda(); };
    const move = (e) => {
      if (id === null) { if (e.pointerType === 'mouse') area.classList.toggle('na-linha', perto(e)); return; } if (e.pointerId !== id) return; const d = e.clientX - x0;
      if (this.modo === 'pinta') { this.alvo = this.#cabe(v0 + d / this.w); if (Math.abs(d) > 6) document.body.classList.add('ja-pintou'); }
      else { const k = 1 / (this.metro * 1.35), dt = Math.max(4, e.timeStamp - tu) / 1000; this.ang = v0 + d * k; this.va = this.va * 0.55 + clamp(((e.clientX - ult) * k) / dt, -9, 9) * 0.45; ult = e.clientX; tu = e.timeStamp; this.girou = true; if (Math.abs(d) > 6) document.body.classList.add('ja-girou'); }
    };
    // parado antes de soltar, o carro fica onde está; solto em movimento, segue girando e perde força
    const solta = (e) => { if (e.pointerId !== id) return; id = null; if (this.modo === 'gira' && (e.timeStamp - tu > 90 || this.reduzido)) this.va = 0; document.body.classList.remove('pinta', 'gira'); this.modo = null; };
    for (const [n, modo] of [[area, null], [pincel, 'pinta'], [roda, 'gira']]) { n.addEventListener('pointerdown', (e) => desce(e, modo ?? (perto(e) ? 'pinta' : 'gira'))); n.addEventListener('pointermove', move); for (const f of ['pointerup', 'pointercancel', 'lostpointercapture']) n.addEventListener(f, solta); }
    pincel.addEventListener('keydown', (e) => { const d = { ArrowLeft: -0.05, ArrowDown: -0.05, ArrowRight: 0.05, ArrowUp: 0.05, PageDown: -0.2, PageUp: 0.2, Home: -1, End: 1 }[e.key]; if (!d || !this.viva) return; e.preventDefault(); this.alvo = this.#cabe(this.alvo + d); document.body.classList.add('ja-pintou'); this.som.acorda(); });
    roda.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -6, PageUp: 6 }[e.key]; if ((!d && e.key !== 'Home') || !this.viva) return; e.preventDefault(); this.va = 0; this.vai = d ? (Math.round((this.vai ?? this.ang) / (V / 24)) + d) * (V / 24) : 0; document.body.classList.add('ja-girou'); });
  }
  // a tinta nova escorre da linha para o lado. Se outra ainda está escorrendo, ela termina depressa e a próxima vem atrás
  escolhe(i) { if (i === this.cor && this.fila === null) return; if (this.q < 1) { this.fila = i; return; } this.antes = this.cor; this.cor = i; this.q = 0; this.fila = null; if (this.x > 1 - this.todo) this.alvo = 0.5; this.#diz(); }
  #diz() {
    const t = TINTAS[this.cor], troca = this.dito !== undefined; this.dito = this.cor; this.pincel.style.setProperty('--lata', t.lata);
    for (const n of this.nomes) { n.children[0].firstElementChild.textContent = t.nome; n.children[1].firstElementChild.textContent = t.de; if (troca && !this.reduzido) [...n.children].forEach((c, j) => c.firstElementChild.animate([{ transform: 'translateY(105%)' }, { transform: 'none' }], { duration: 700, delay: 60 * j, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' })); }
  }
  get frente() { const x = this.q; return x < 1 ? 1 - (1 - x) ** 2.4 : 1; }
  // o ângulo mais curto até a pose da cena: é por ele que o carro volta quando a rolagem sai daqui
  get volta() { const a = ((this.ang % V) + V) % V; return a > Math.PI ? a - V : a; }
  // devolve se algo ainda se mexe
  anda(dt, viva) {
    if (this.viva && !viva) { this.alvo = 0.5; this.va = 0; this.vai = null; this.ang = this.volta; if (this.fila !== null) { this.q = 1; this.escolhe(this.fila); } } this.viva = viva; const { x: x0, ang: a0, q: q0 } = this, r = this.reduzido;
    this.x += (this.alvo - this.x) * (r ? 1 : 1 - Math.exp(-15 * dt)); if (Math.abs(this.alvo - this.x) < 0.0002) this.x = this.alvo; this.vx = dt > 0 ? (this.x - x0) / dt : 0;
    if (this.vai !== null) { this.ang += (this.vai - this.ang) * (r ? 1 : 1 - Math.exp(-9 * dt)); if (Math.abs(this.vai - this.ang) < 0.0006) { this.ang = this.vai; this.vai = null; } }
    else if (this.modo !== 'gira' && this.va) { this.ang += this.va * dt; this.va *= Math.exp(-2.9 * dt); if (Math.abs(this.va) < 0.012) this.va = 0; }
    if (this.q < 1) { this.q = r ? 1 : Math.min(1, this.q + (dt / 0.85) * (this.fila === null ? 1 : 3)); if (this.q === 1 && this.fila !== null) { const f = this.fila; this.fila = null; this.escolhe(f); } }
    // a pistola: chia enquanto a linha anda ou a tinta escorre, no ouvido de onde ela está
    const s = viva ? Math.max(this.q < 1 ? 0.5 * Math.sin(Math.PI * this.q) : 0, this.modo === 'pinta' ? Math.min(0.75, Math.abs(this.vx) * 1.6) : 0) : 0; this.spray += (s - this.spray) * (1 - Math.exp(-(s > this.spray ? 16 : 6) * dt)); if (this.spray > 0.003) { this.som.vento = Math.max(this.som.vento, this.spray); this.som.lado = this.x * 2 - 1; } else this.spray = 0;
    if (this.x !== x0 || this.nx === undefined) { const n = Math.round((1 - this.x) * 100); if (n !== this.nx) { this.nx = n; this.pincel.setAttribute('aria-valuenow', 100 - n); this.pincel.setAttribute('aria-valuetext', `${n}% pintado`); } document.body.classList.toggle('c-todo', this.x < this.todo); }
    if (this.ang !== a0 || this.na === undefined) { const g = Math.round((this.volta * 360) / V); if (g !== this.na) { this.na = g; this.agulha.setAttribute('transform', `rotate(${-g} 24 24)`); this.roda.setAttribute('aria-valuenow', g); this.roda.setAttribute('aria-valuetext', `${g} graus`); } }
    return this.x !== x0 || this.ang !== a0 || this.q !== q0 || this.q < 1;
  }
}
