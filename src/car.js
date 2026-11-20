// Carro: abre o modelo preparado, veste os materiais e expõe o que se mexe (rodas, asas e volante).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { studio } from './studio.js';
import { pele, traco, quinas } from './raio.js';

export const VERMELHO = '#e64500', TITANIO = '#b3b0ac';
// o modelo veio com o 27. O 5 é desenhado aqui, com o mesmo traço grosso e as mesmas pontas retas
function cinco() {
  const c = document.createElement('canvas'); c.width = 384; c.height = 264; const x = c.getContext('2d'); x.fillRect(0, 0, 384, 264); x.fillStyle = '#fff';
  x.fill(new Path2D('M124 13H272V60H168L165.5 91C175 88 186 87 197 87C250 87 287.5 120 287.5 170.5C287.5 221 247 256 190 256C161 256 134 249 112 237V188C135 202 161 209 190 209C221 209 240.5 195 240.5 170.5C240.5 146 224 134 197 134C168 134 140 143 113 158Z'));
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t;
}
const textura = (nome, cor = false) => { const t = new THREE.TextureLoader().load(`assets/model/${nome}.webp`); t.flipY = false; t.anisotropy = 8; if (cor) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = cor ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t; };

const ESCURA = new THREE.Color(0x121213), VIVA = new THREE.Color(VERMELHO);
const PINTURA = 1, CARBONO = 2, PNEU = 3, CRU = { value: 0 }, PILAR = { value: 0 }, COR = { value: new THREE.Color(VERMELHO) }, FAIXA = { value: new THREE.Color(VERMELHO) }, BICO = { value: new THREE.Color(VERMELHO) }, MEU = { value: 0 }, ARGOLAS = 4;
// trama 2x2: x diz qual fio está por cima, y o relevo do fio. De longe, quando o fio fica menor que um pixel, vira um tom só
const TRAMA = `vec2 trama(float n){ vec2 w=vec2(vLPos.x+vLPos.y*.35,vLPos.z*.8-vLPos.y)*n, c=floor(w), q=fract(w)-.5; float f=max(fwidth(w.x),fwidth(w.y)), s=step(2.,mod(c.x+c.y,4.)), p=s>.5?q.x:q.y; float k=smoothstep(.35,1.,f); return vec2(mix(s,.5,k),mix(1.-p*p*2.4,.8,k)); }`;
const VERNIZ = {
  key: 'verniz', uniforms: { uCru: CRU, uPilar: PILAR, uVivo: COR }, pars: `uniform float uCru,uPilar; uniform vec3 uVivo; float pil; ${TRAMA}`,
  color: `
    if(uKind==${PINTURA}&&!gl_FrontFacing) diffuseColor.rgb=vec3(.012);
    float fio=0.; if(uKind==${PINTURA}&&uCru>0.){ vec2 t=trama(95.); fio=t.x-.5; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.0125,.0122,.012)*mix(.35,2.1,t.x)*t.y,uCru); }
    if(uKind==${CARBONO}){ vec2 w=vec2(vLPos.x+vLPos.y*.35,vLPos.z*.8-vLPos.y)*420.; float f=max(fwidth(w.x),fwidth(w.y)); float c=mod(floor(w.x)+floor(w.y),4.)<2.?1.55:.55; diffuseColor.rgb*=mix(c,1.05,smoothstep(.35,1.,f)); }
    pil=0.; if(uPilar>0.) pil=step(abs(vLPos.x),.036)*smoothstep(.7635,.7655,vLPos.y)*smoothstep(.916,.910,vLPos.y)*step(-.72,vLPos.z)*step(vLPos.z,-.45)*uPilar;`, output: 'outgoingLight=mix(outgoingLight,uVivo,pil*.86);\n#include <opaque_fragment>',
  rough: `if(uKind==${PINTURA}&&uCru>0.){ roughnessFactor=mix(roughnessFactor,.4-fio*.22,uCru); metalnessFactor=mix(metalnessFactor,.35,uCru); } if(uKind==${PINTURA}&&!gl_FrontFacing){ roughnessFactor=.9; metalnessFactor=0.; }`,
  after: `if(uKind==${PINTURA}&&!gl_FrontFacing) material.clearcoat=0.;`,
};
// pneu macio: em vez da marca do fornecedor, dois arcos vermelhos limpos, que também mostram a roda girando
const FOSCO = {
  key: 'fosco',
  color: `if(uKind==${PNEU}){ float r=length(vLPos.yz), a=abs(atan(vLPos.y,vLPos.z)); float e=fwidth(r)+.0004, k=fwidth(a)*step(.02,a)*step(a,3.12)+.004;
      float faixa=smoothstep(.2745-e,.2745+e,r)*(1.-smoothstep(.2885-e,.2885+e,r))*smoothstep(.62-k,.62+k,a)*(1.-smoothstep(2.52-k,2.52+k,a))*step(.5,abs(vLado));
      diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.3*smoothstep(.3,.325,r)),uFaixa,faixa); }
    if(uKind==${ARGOLAS}&&vLPos.z<-1.) diffuseColor.rgb=uBico;
    #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
      if(uMeu>0.){ vec3 c=diffuseColor.rgb; diffuseColor.rgb=mix(c,uFaixa*min(1.,c.r*1.25),smoothstep(1.6,2.6,c.r/(max(c.g,c.b)+.002))); }
    #endif`,
  vertPars: 'varying float vLado;', vert: 'vLado=normal.x;', pars: 'varying float vLado; uniform vec3 uFaixa,uBico; uniform float uMeu;', uniforms: { uFaixa: FAIXA, uBico: BICO, uMeu: MEU },
};

function materiais() {
  const phys = (o, x) => studio(new THREE.MeshPhysicalMaterial(o), { ...VERNIZ, ...x }), std = (o, x) => studio(new THREE.MeshStandardMaterial(o), { ...FOSCO, ...x }), m = {};
  m.titanio = phys({ color: TITANIO, metalness: 0.55, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.03 }, { kind: PINTURA, boost: 1.6 });
  m.vermelho = phys({ color: VERMELHO, metalness: 0.12, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.03 }, { kind: PINTURA });
  m.preto = phys({ color: 0x121213, metalness: 0.2, roughness: 0.44, clearcoat: 1, clearcoatRoughness: 0.08 }, { kind: PINTURA });
  m.asa = phys({ color: 0x121213, metalness: 0.12, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.03 });
  m.carbono = phys({ color: 0x1b1c1e, metalness: 0.2, roughness: 0.46, clearcoat: 0.8, clearcoatRoughness: 0.12 }, { kind: CARBONO });
  m.bronze = phys({ color: 0x8e8075, metalness: 0.7, roughness: 0.4, clearcoat: 0.4, clearcoatRoughness: 0.2 });
  m.espelho = std({ color: 0xdfe2e5, metalness: 1, roughness: 0.03 }, { boost: 3 });
  m.peca = std({ vertexColors: true, metalness: 0.35, roughness: 0.5 }, { key: 'fosco-cor', boost: 1.4 });
  m.aro = std({ vertexColors: true, metalness: 0.7, roughness: 0.38 }, { key: 'fosco-cor', boost: 2 });
  m.metal = std({ color: 0x9a9c9f, metalness: 1, roughness: 0.32 }, { boost: 2.6 });
  m.disco = std({ color: 0x2a2a2c, metalness: 0.3, roughness: 0.6 });
  m.pneu = std({ color: 0x343436, metalness: 0, roughness: 0.66 }, { kind: PNEU, boost: 1.5 });
  m.cinto = std({ color: 0x101011, metalness: 0, roughness: 0.9 });
  m.volante = std({ map: textura('volante', true), metalness: 0.1, roughness: 0.6 }, { key: 'fosco-mapa' });
  m.luz = std({ map: textura('luz', true), metalness: 0.2, roughness: 0.4 }, { key: 'fosco-mapa' });
  m.tela = std({ color: 0x030303, metalness: 0, roughness: 0.18 }); m.giros = std({ color: 0x0b0b0c, metalness: 0, roughness: 0.35 }); m.leds = std({ color: 0x141416, metalness: 0, roughness: 0.4 });
  const adesivo = (o, key, kind) => { const a = std({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, metalness: 0, roughness: 0.4, ...o }, { key, kind }); a.userData.adesivo = true; return a; };
  m.aneis = adesivo({ color: VERMELHO, alphaMap: textura('aneis') }, 'adesivo', ARGOLAS); m.aneisAsa = adesivo({ color: 0x0c0b0b, alphaMap: m.aneis.alphaMap }, 'adesivo'); m.numero = adesivo({ color: VERMELHO, alphaMap: textura('27') }, 'adesivo'); m.numero.userData.placas = { 27: m.numero.alphaMap, 5: cinco() }; m.botoes = adesivo({ map: textura('botoes', true) }, 'adesivo-mapa');
  const VIDRO = `vec3 e_=totalSpecular; float a_=clamp(opacity+max(e_.r,max(e_.g,e_.b))*.55,0.,1.); gl_FragColor=vec4(totalDiffuse*opacity+e_,a_);`;
  m.vidro = studio(new THREE.MeshPhysicalMaterial({ color: 0x0b0d0e, metalness: 0, roughness: 0, ior: 1.5, transparent: true, opacity: 0.3, depthWrite: false, premultipliedAlpha: true }), { key: 'vidro', output: VIDRO });
  return m;
}

// recebe o endereço ou o arquivo já baixado
export async function loadCar(de = 'assets/model/r26.glb') {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder); return new Car((await (de instanceof ArrayBuffer ? loader.parseAsync(de, '') : loader.loadAsync(de))).scene);
}

// o arquivo guarda posições comprimidas: aqui voltam a metros, porque os shaders desenham a trama e a faixa pela posição
function abre(mesh, centro) {
  const g = mesh.geometry, p = g.attributes.position, out = new Float32Array(p.count * 3), v = new THREE.Vector3(), c = g.attributes.color;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld); if (centro) v.sub(centro); v.toArray(out, i * 3); } g.setAttribute('position', new THREE.BufferAttribute(out, 3));
  if (c) { const k = new Float32Array(c.count * 3), q = new THREE.Color(); for (let i = 0; i < c.count; i++) { q.setRGB(c.getX(i), c.getY(i), c.getZ(i), THREE.SRGBColorSpace).toArray(k, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(k, 3)); }
  g.computeBoundingSphere(); return g;
}

export class Car {
  constructor(src) {
    this.root = new THREE.Group(); this.mat = materiais(); this.pecas = []; src.updateMatrixWorld(true);
    const grupos = {}; src.traverse((o) => { if (o.isMesh) { const [g] = o.name.split('-'); (grupos[g] ||= { malhas: [], dados: {} }).malhas.push(o); } else if (o.name) (grupos[o.name] ||= { malhas: [], dados: {} }).dados = o.userData; });
    const veste = (o, centro) => { const nome = o.name.split('-')[1], m = new THREE.Mesh(abre(o, centro), this.mat[nome] || this.mat.peca); m.name = o.name; m.frustumCulled = false; if (m.material.transparent) m.renderOrder = nome === 'vidro' ? 12 : 8; this.pecas.push(m); return m; };
    const V = (a) => new THREE.Vector3(...a);
    grupos.corpo.malhas.forEach((o) => this.root.add(veste(o)));
    // rodas: uma dianteira e uma traseira, espelhadas para o outro lado. A cambagem fica no cubo; o giro, dentro dele
    this.rodas = []; for (const g of ['rodaF', 'rodaT']) { const { malhas, dados } = grupos[g], c = V(dados.centro), pecas = malhas.map((o) => veste(o, c)); pecas.forEach((m) => m.geometry.rotateZ(dados.cambagem)); for (const lado of [1, -1]) { const cubo = new THREE.Group(), gira = new THREE.Group(); cubo.position.set(c.x * lado, c.y, c.z); cubo.scale.x = lado; gira.rotation.order = 'ZXY'; gira.rotation.z = -dados.cambagem; pecas.forEach((m) => gira.add(lado === 1 ? m : m.clone())); cubo.add(gira); this.root.add(cubo); this.rodas.push({ cubo, gira, frente: g === 'rodaF', lado }); } }
    // asas: cada conjunto móvel gira em torno do próprio eixo
    const asa = (g) => { const { malhas, dados } = grupos[g], p = V(dados.pivo), n = new THREE.Group(); n.position.copy(p); malhas.forEach((o) => n.add(veste(o, p))); this.root.add(n); return { n, eixo: V(dados.eixo).normalize() }; };
    this.asaT = asa('flapT'); this.asasF = [asa('flapE'), asa('flapD')];
    const box = new THREE.Box3(); grupos.volante.malhas.forEach((o) => box.expandByObject(o)); const c = box.getCenter(new THREE.Vector3()); this.volante = new THREE.Group(); this.volante.position.copy(c); grupos.volante.malhas.forEach((o) => this.volante.add(veste(o, c))); this.root.add(this.volante);
    this.moveis = this.pecas.filter((m) => /^flap/.test(m.name) && !/peca/.test(m.name)).map((m) => [m, m.material, /aneis/.test(m.name) ? this.mat.aneisAsa : this.mat.asa]);
    this.angulo = 0; this.asas(0);
  }
  // k: 0 modo curva (asas fechadas, mais pressão), 1 modo reta (abertas, menos arrasto)
  asas(k) { this.asa = k; this.asaT.n.quaternion.setFromAxisAngle(this.asaT.eixo, k * 0.4); this.asasF.forEach((a) => a.n.quaternion.setFromAxisAngle(a.eixo, k * 0.2)); }
  // preto sobre preto não se vê: na cena das asas, o que se mexe fica vermelho. k: 0 pintura normal, 1 vermelho
  asaVermelha(k) { const on = k > 0.002; if (on) this.mat.asa.color.lerpColors(ESCURA, VIVA, k); if (on === this.asaCor || this.emRaio) return; this.asaCor = on; for (const [m, normal, cor] of this.moveis) m.material = on ? cor : normal; }
  // 0 pintado, 1 em carbono cru: a tinta some e fica a trama
  cru(k) { CRU.value = k; }
  // tinta de quem visita: a lataria toda numa cor só, e tudo o que era vermelho acompanha. Sem `corpo`, volta a pintura do R26
  tinta(t) {
    if (this.tom === t) return; this.tom = t; const m = this.mat, seu = !!t?.corpo; m.titanio.color.set(seu ? t.corpo : TITANIO); m.vermelho.color.set(seu ? t.corpo : VERMELHO); m.vermelho.metalness = seu ? 0.55 : 0.12; m.vermelho.userData.boost.value = seu ? 1.6 : 1;
    MEU.value = seu ? 1 : 0; for (const c of [m.aneis.color, FAIXA.value]) c.set(seu ? t.vivo : VERMELHO); for (const c of [m.numero.color, BICO.value]) c.set(seu ? t.bico : VERMELHO);
  }
  numero(n) { const m = this.mat.numero; m.alphaMap = m.userData.placas[n]; }
  // o pilar do halo aceso em vermelho: é nele que a linha termina
  pilar(k) { PILAR.value = k; }
  // prepara as linhas: as quinas saem de cada malha uma vez, e as rodas repetidas dividem as mesmas
  async linhas(respira = async () => 0) {
    const M = { pele: pele({ peso: 0.5, veu: 0.05 }), fundo: pele({ peso: 0.22, veu: 0.02 }), quina: traco({ peso: 0.42, largura: 1 }), fina: traco({ peso: 0.16, largura: 1 }) }, feitas = new Map(); this.raioM = M; this.vira = [];
    // pintura e pneus desenham a forma; o miolo aparece mais fraco, e adesivo não tem volume para radiografar
    const forte = new Set(['titanio', 'vermelho', 'preto', 'pneu']), some = /aneis|numero|botoes|volante$|tela|giros|leds|vidro|luz/, miudo = /aro|disco|peca|metal|cinto|volante/; const lista = []; this.root.traverse((o) => { if (o.isMesh) lista.push(o); });
    let t0 = performance.now(); for (const o of lista) { if (performance.now() - t0 > 7) { await respira(); t0 = performance.now(); } const nome = o.name.split('-')[1], x = { o, solido: o.material, raio: some.test(nome) ? null : forte.has(nome) ? M.pele : M.fundo }; if (x.raio && !o.name.startsWith('volante')) { let g = feitas.get(o.geometry); if (!g) feitas.set(o.geometry, (g = quinas(o.geometry, miudo.test(nome) ? 50 : 36, miudo.test(nome) ? 0.16 : 0.09))); x.t = new THREE.Mesh(g, miudo.test(nome) ? M.fina : M.quina); x.t.frustumCulled = false; x.t.renderOrder = 5; x.t.visible = false; o.add(x.t); } this.vira.push(x); }
  }
  // liga e desliga o raio X no carro inteiro de uma vez
  raio(on) { if (this.emRaio === on || !this.vira) return; this.emRaio = on; for (const { o, solido, raio, t } of this.vira) { if (raio) { o.material = on ? raio : solido; if (t) t.visible = on; } else o.material.visible = !on; } this.asaCor = false; }
  gira(a) { this.angulo = a; this.rodas.forEach((r) => (r.gira.rotation.x = -a)); }
  esterca(a) { this.rodas.forEach((r) => { if (r.frente) r.cubo.rotation.y = a; }); this.volante.rotation.z = a * 6; }
}
