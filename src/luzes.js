// Carregamento e largada: cinco luzes acendem conforme o carro carrega, apagam juntas, a linha desce e as metades se abrem.
// Só opacidade e transform: quem anima é o navegador, fora da fila do JavaScript, então tudo segue liso enquanto o carro é montado.
const el = document.getElementById('largada'), painel = el.querySelector('.luzes'), luzes = [...painel.children], folhas = el.querySelectorAll('.folha');
export const espera = (ms) => new Promise((r) => setTimeout(r, ms));
export const quadro = () => new Promise((r) => requestAnimationFrame(r)); // só anda com a aba à vista
export const respira = () => (document.hidden ? espera(0) : quadro()); // link aberto em outra aba: o carro vai sendo montado lá mesmo

// uma luz de cada vez, nunca duas no mesmo instante: o ritmo é o da largada mesmo quando tudo já está guardado no aparelho
const RITMO = 300; let meta = 0, acesas = 0, fila = null;
export function progresso(v) { meta = Math.max(meta, Math.min(5, Math.floor(v * 5 + 1e-6))); if (!fila && acesas < meta) fila = acende(); return fila || Promise.resolve(); } // sem luz a acender a fila não começa: ela só se libera depois da primeira espera
async function acende() { while (acesas < meta) { luzes[acesas++].classList.add('acesa'); await espera(RITMO); } fila = null; }

export async function larga(fio, reduzido, abrindo) {
  await progresso(1); while (acesas < 5) await espera(50); await espera(520); await quadro();
  painel.classList.add('apagadas'); await espera(reduzido ? 250 : 430);
  if (reduzido) { fio.style.transform = 'none'; abrindo(); await el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }).finished; el.remove(); return; }
  // o fio passa da tela por cima e por baixo (150% da altura): 1/6 dele fica antes do topo
  await fio.animate([{ transform: 'scaleY(.16)' }, { transform: 'scaleY(1)' }], { duration: 760, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' }).finished; await espera(90);
  abrindo(); const abre = (f, x) => f.animate([{ transform: 'none' }, { transform: `translate3d(${x},0,0)` }], { duration: 1250, easing: 'cubic-bezier(.76,0,.14,1)', fill: 'forwards' }).finished;
  await Promise.all([abre(folhas[0], '-101%'), abre(folhas[1], '101%')]); el.remove();
}
