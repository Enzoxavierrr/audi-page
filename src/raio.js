// Raio X: o carro só em linhas. Duas famílias somadas: o contorno, que o shader acha onde a superfície vira de lado, e as quinas,
// tiradas da malha uma vez. Nada escreve profundidade, então tudo aparece através de tudo.
import * as THREE from 'three';

export const RAIO = {
  uTinta: { value: new THREE.Color() }, uQuente: { value: new THREE.Color() }, uAlfa: { value: 1 }, uSoma: { value: 0 },
  uForca: { value: 0 }, uFase: { value: 0 }, uFonte: { value: new THREE.Vector3(0, 0.2, 0.3) }, uTela: { value: new THREE.Vector2(1, 1) }, uDpr: { value: 1 }, uMeio: { value: 20 }, uTopo: { value: new THREE.Vector2(1e6, 2e6) },
};
// o que está do lado de lá do carro fica mais fraco: é isso que dá profundidade a um desenho só de linhas
// uTopo: faixa de cima da tela, em pixels, onde o desenho some para não brigar com o cabeçalho
// a tinta esquenta perto da bateria quando a força sai. uSoma 1: luz que soma no escuro; 0: tinta que cobre no claro
const TINTA = `uniform vec3 uTinta,uQuente,uFonte; uniform float uAlfa,uSoma,uForca,uMeio; uniform vec2 uTopo;
  vec4 tinta(float a, vec3 w, float q){ float d=distance(w,uFonte); float h=clamp(q+uForca*.9*exp(-d*d*1.1),0.,1.); vec3 c=mix(uTinta,uQuente,h); a*=mix(1.15,.2,smoothstep(-.55,.6,distance(w,cameraPosition)-uMeio)); a=clamp(a*(1.+h*.8),0.,1.)*uAlfa*(1.-smoothstep(uTopo.x,uTopo.y,gl_FragCoord.y)); return vec4(c*a,a*(1.-uSoma)); }`;
const JEITO = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false };

// forca: quanto o contorno pesa · cheio: véu nas bordas, para o volume não sumir
export function pele({ peso = 0.6, veu = 0.07, quente = 0 } = {}) {
  return new THREE.ShaderMaterial({ ...JEITO, uniforms: { ...RAIO, uPeso: { value: peso }, uVeu: { value: veu }, uQ: { value: quente } },
    vertexShader: 'varying vec3 vN,vP,vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 p=viewMatrix*w; vP=p.xyz; vN=normalMatrix*normal; gl_Position=projectionMatrix*p; }',
    fragmentShader: `${TINTA} uniform float uPeso,uVeu,uQ,uDpr; varying vec3 vN,vP,vW;
      void main(){ float d=abs(dot(normalize(vN),normalize(vP))), w=max(fwidth(d),1e-4), k=1.-smoothstep(.45*uDpr,1.25*uDpr,d/w); k*=1.-smoothstep(.16,.5,w); float v=1.-d; gl_FragColor=tinta(k*uPeso+v*v*v*uVeu,vW,uQ); }` });
}
// linhas com espessura em pixels: cada segmento é um retângulo que sempre olha para a câmera. O caminho (0 a 1) serve para a energia correr
export function traco({ peso = 0.8, largura = 1, quente = 0, corre = 0 } = {}) {
  return new THREE.ShaderMaterial({ ...JEITO, uniforms: { ...RAIO, uPeso: { value: peso }, uLarg: { value: largura }, uQ: { value: quente }, uCorre: { value: corre } },
    vertexShader: `attribute vec3 a,b; attribute vec2 s; uniform vec2 uTela; uniform float uLarg; varying vec3 vW; varying float vS;
      void main(){ vec4 A=projectionMatrix*modelViewMatrix*vec4(a,1.), B=projectionMatrix*modelViewMatrix*vec4(b,1.); vec2 d=(B.xy/B.w-A.xy/A.w)*uTela; float l=length(d); d=l>1e-5?d/l:vec2(1.,0.);
        vec4 p=position.x<.5?A:B; p.xy+=(vec2(-d.y,d.x)*position.y+d*(position.x*2.-1.)*.5)*uLarg/uTela*p.w; vW=(modelMatrix*vec4(mix(a,b,position.x),1.)).xyz; vS=mix(s.x,s.y,position.x); gl_Position=p; }`,
    fragmentShader: `${TINTA} uniform float uPeso,uQ,uCorre,uFase; varying vec3 vW; varying float vS;
      void main(){ float q=uQ, a=uPeso; if(uCorre>0.){ float f=fract(vS*uCorre-uFase); q=max(q,uForca*smoothstep(.0,.9,f)*(1.-smoothstep(.95,1.,f))); a=mix(a,1.,q*uForca); } gl_FragColor=tinta(a,vW,q); }` });
}
const LADO = new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0]), 3);
// pares: [ax,ay,az, bx,by,bz, ...] · s: caminho no começo e no fim de cada segmento
export function linhas(pares, s = null) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', LADO); g.setIndex([0, 1, 2, 2, 1, 3]); const buf = new THREE.InstancedInterleavedBuffer(pares, 6);
  g.setAttribute('a', new THREE.InterleavedBufferAttribute(buf, 3, 0)); g.setAttribute('b', new THREE.InterleavedBufferAttribute(buf, 3, 3)); const n = pares.length / 6;
  g.setAttribute('s', new THREE.InstancedBufferAttribute(s || new Float32Array(n * 2), 2)); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 10); return g;
}
// quinas da malha acima de um ângulo. Pedaço menor que `minimo` (parafuso, rebite) só sujaria o desenho e sai
export function quinas(g, graus = 32, minimo = 0) {
  const p = new THREE.EdgesGeometry(g, graus).attributes.position.array; if (!minimo) return linhas(p);
  const n = p.length / 6, ids = new Map(), no = (i) => { const k = `${Math.round(p[i] * 2e3)},${Math.round(p[i + 1] * 2e3)},${Math.round(p[i + 2] * 2e3)}`; let v = ids.get(k); if (v === undefined) ids.set(k, (v = ids.size)); return v; };
  const A = new Int32Array(n), B = new Int32Array(n); for (let i = 0; i < n; i++) { A[i] = no(i * 6); B[i] = no(i * 6 + 3); } const pai = Int32Array.from({ length: ids.size }, (_, i) => i), raiz = (a) => { while (pai[a] !== a) a = pai[a] = pai[pai[a]]; return a; };
  for (let i = 0; i < n; i++) pai[raiz(A[i])] = raiz(B[i]); const cx = new Map(); for (let i = 0; i < n; i++) { const r = raiz(A[i]); let c = cx.get(r); if (!c) cx.set(r, (c = [9, 9, 9, -9, -9, -9])); for (let j = 0; j < 6; j++) { const v = p[i * 6 + j], e = j % 3; if (v < c[e]) c[e] = v; if (v > c[e + 3]) c[e + 3] = v; } }
  const fica = []; for (let i = 0; i < n; i++) { const c = cx.get(raiz(A[i])); if (Math.hypot(c[3] - c[0], c[4] - c[1], c[5] - c[2]) >= minimo) for (let j = 0; j < 6; j++) fica.push(p[i * 6 + j]); } return linhas(new Float32Array(fica));
}
