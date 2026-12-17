// junta em site/ só o que o navegador usa. É essa pasta que vai para o ar, com o carro dentro
import { cpSync, existsSync, mkdirSync, readdirSync, renameSync, statSync } from 'node:fs';

const FORA = 'site', LEVA = ['index.html', 'css', 'js/app.js', 'assets'];
if (!existsSync('assets/model/r26.glb')) { console.error('Falta o carro: rode `npm run preparar` antes.'); process.exit(1); }
if (existsSync(FORA)) { mkdirSync('.antigos', { recursive: true }); renameSync(FORA, `.antigos/site-${Date.now()}`); }
mkdirSync(FORA + '/js', { recursive: true });
for (const f of LEVA) cpSync(f, `${FORA}/${f}`, { recursive: true, filter: (de) => !/\.DS_Store$|\.map$/.test(de) });

const pesa = (p) => (statSync(p).isDirectory() ? readdirSync(p).reduce((a, f) => a + pesa(`${p}/${f}`), 0) : statSync(p).size);
console.log(`site/ pronta: ${(pesa(FORA) / 1048576).toFixed(1)} MB`);
