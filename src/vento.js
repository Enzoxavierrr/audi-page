// Vento: linhas que passam rente ao carro. O desenho sai da silhueta do próprio modelo, medida uma vez.
// Na reta elas seguem lisas. Na curva dobram junto com o caminho, sobem atrás da asa fechada, e outras, vermelhas, descem prensando o carro.
import * as THREE from 'three';

// silhueta vista de cima: a altura mais alta do carro em cada quadradinho do chão
const NX = 27, NZ = 113, X0 = -1.04, Z0 = -2.8, D = 0.08, DZ = 0.05;
function silhueta(root) {
  const H = new Float32Array(NX * NZ), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); root.updateMatrixWorld(true);
  const pinta = (x, y, z) => { const i = Math.round((x - X0) / D), j = Math.round((z - Z0) / DZ); if (i >= 0 && i < NX && j >= 0 && j < NZ && y > H[j * NX + i]) H[j * NX + i] = y; };
  root.traverse((o) => {
    if (!o.isMesh || o.geometry.isInstancedBufferGeometry || !o.geometry.index) return; const p = o.geometry.attributes.position, k = o.geometry.index, m = o.matrixWorld;
    for (let t = 0; t < k.count; t += 3) {
      a.fromBufferAttribute(p, k.getX(t)).applyMatrix4(m); b.fromBufferAttribute(p, k.getX(t + 1)).applyMatrix4(m); c.fromBufferAttribute(p, k.getX(t + 2)).applyMatrix4(m);
      const lado = Math.max(Math.abs(a.x - b.x), Math.abs(b.x - c.x), Math.abs(c.x - a.x)) / D, fundo = Math.max(Math.abs(a.z - b.z), Math.abs(b.z - c.z), Math.abs(c.z - a.z)) / DZ, n = Math.min(40, Math.ceil(Math.max(lado, fundo)) || 1);
      for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const q = u / n, r = v / n, s = 1 - q - r; pinta(a.x * q + b.x * r + c.x * s, a.y * q + b.y * r + c.y * s, a.z * q + b.z * r + c.z * s); }
    }
  });
  return (x, z) => { const f = (x - X0) / D, g = (z - Z0) / DZ; let m = 0; for (let i = Math.floor(f); i <= Math.ceil(f); i++) for (let j = Math.floor(g) - 1; j <= Math.ceil(g) + 1; j++) if (i >= 0 && i < NX && j >= 0 && j < NZ) m = Math.max(m, H[j * NX + i]); return m; };
}

const VERT = /* glsl */ `
attribute vec3 antes, depois, muda; attribute vec4 info; uniform float uLarg, uFecha, uCurva; uniform vec2 uTela; varying float vLado, vS, vSem, vTipo;
vec4 em(vec3 p, float d){ p.y+=d*uFecha; p.x+=uCurva*p.z*p.z; return projectionMatrix*modelViewMatrix*vec4(p,1.); }
void main(){ vLado=info.x; vS=info.y; vSem=info.z; vTipo=info.w; vec4 c=em(position,muda.y), a=em(antes,muda.x), b=em(depois,muda.z);
  vec2 d=(b.xy/b.w-a.xy/a.w)*uTela; float l=length(d); d=l>1e-4?d/l:vec2(1.,0.); c.xy+=vec2(-d.y,d.x)*info.x*uLarg*(1.+vTipo*(.4+1.5*vS))/uTela*c.w; gl_Position=c; }`;
const FRAG = /* glsl */ `
uniform float uTempo, uAlfa, uFecha, uFim; uniform vec3 uCor, uQuente; varying float vLado, vS, vSem, vTipo;
void main(){ float borda=smoothstep(0.,.75,1.-abs(vLado)), a;
  if(vTipo<.5){ float f=fract(vS*1.5-uTempo*(.8+vSem*.5)+vSem*13.); a=.13+pow(f,4.)*.62; a*=smoothstep(0.,.2,vS)*(1.-smoothstep(uFim,uFim+.26,vS)); }
  else { float f=fract(vS*.9-uTempo*1.7+vSem*7.); a=(.45+pow(f,2.5)*.8)*smoothstep(0.,.6,vS)*uFecha; }
  a=clamp(a,0.,1.)*borda*uAlfa; vec3 c=mix(uCor,uQuente,vTipo); gl_FragColor=vec4(c*a,a); }`;

export class Vento {
  constructor(root) {
    const alt = silhueta(root), pos = [], ant = [], dep = [], mud = [], info = [], idx = []; let semente = 0;
    const fita = (P, dy, tipo) => {
      const n = P.length, base = pos.length / 3, s = (semente = (semente + 0.61803398875) % 1), em = (i) => Math.min(n - 1, Math.max(0, i));
      for (let i = 0; i < n; i++) for (const l of [-1, 1]) { pos.push(...P[i]); ant.push(...P[em(i - 1)]); dep.push(...P[em(i + 1)]); mud.push(dy[em(i - 1)], dy[i], dy[em(i + 1)]); info.push(l, i / (n - 1), s, tipo); }
      for (let i = 0; i < n - 1; i++) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    };
    const N = 120, zs = Array.from({ length: N }, (_, i) => -6 + (i / (N - 1)) * 13);
    // cada linha é um fio esticado por cima da silhueta: encosta onde precisa e alisa no resto
    const corre = (x, y0) => {
      const piso = zs.map((z) => { const h = alt(x, z); return h ? h + 0.045 : 0; }); let y = piso.map((h) => Math.max(y0, h));
      for (let k = 0; k < 90; k++) { const q = y.slice(); for (let i = 1; i < N - 1; i++) y[i] = Math.max(piso[i], q[i] * 0.4 + (q[i - 1] + q[i + 1]) * 0.3); }
      // asa fechada: o ar desce até ela e é jogado para cima atrás
      const dy = zs.map((z, i) => { const perto = Math.exp(-(((y[i] - 0.95) / 0.42) ** 2)) * (Math.abs(x) < 0.62 ? 1 : 0.35), s = Math.min(1, Math.max(0, (z - 2.35) / 3.2)); return s * s * (3 - 2 * s) * 1.5 * perto - 0.16 * Math.exp(-(((z - 1.5) / 0.9) ** 2)) * Math.max(0, Math.min(1, (y[i] - 1.05) / 0.4)); });
      fita(zs.map((z, i) => [x, y[i], z]), dy, 0);
    };
    for (let i = 0; i < 26; i++) { const u = (i + 0.5) / 26, x = ((i * 0.61803398875) % 1) * 1.7 - 0.85; corre(x, 0.62 + 0.88 * u); }
    for (let i = 0; i < 4; i++) corre((i % 2 ? 1 : -1) * (1.06 + i * 0.04), 0.5 + 0.13 * i);
    // o que prensa: fios curtos caindo sobre as duas asas e sobre a carroceria
    const cai = (x, z, alto) => { const h = alt(x, z) + 0.03, n = 14; fita(Array.from({ length: n }, (_, i) => { const s = i / (n - 1); return [x, h + alto * (1 - s), z - 0.2 * (1 - s) * (1 - s)]; }), new Array(n).fill(0), 1); };
    for (let i = 0; i < 9; i++) cai(-0.48 + i * 0.12, 2.44 + (i % 2) * 0.08, 0.6 + ((i * 0.37) % 1) * 0.35); for (const l of [-1, 1]) for (let i = 0; i < 5; i++) cai(l * (0.34 + i * 0.13), -2.3 + i * 0.03, 0.55 + ((i * 0.53) % 1) * 0.3);
    const g = new THREE.BufferGeometry(), A = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); g.setIndex(idx); A('position', pos, 3); A('antes', ant, 3); A('depois', dep, 3); A('muda', mud, 3); A('info', info, 4); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 12);
    this.u = { uTempo: { value: 0 }, uLarg: { value: 1 }, uFecha: { value: 0 }, uCurva: { value: 0 }, uTela: { value: new THREE.Vector2(1, 1) }, uAlfa: { value: 0 }, uFim: { value: 0.74 }, uCor: { value: new THREE.Color() }, uQuente: { value: new THREE.Color() } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 30; this.mesh.visible = false; root.add(this.mesh);
  }
  // perto: visto de trás, o rastro vem para cima da câmera, então ele acaba logo depois da asa
  mede(w, h, dpr, perto) { this.u.uFim.value = perto ? 0.46 : 0.74; this.u.uTela.value.set(w * dpr, h * dpr).multiplyScalar(0.5); this.u.uLarg.value = 0.95 * dpr; }
  // alfa 0 a 1 · fecha: quanto as asas prensam · curva: quanto o caminho dobra · cor: a mesma das letras do lado, para sumir ao passar por cima delas
  veste(alfa, { fecha = 0, curva = 0, cor = [0, 0, 0], quente = [0.9, 0.27, 0] } = {}) { const { u } = this; this.mesh.visible = alfa > 0.004; u.uAlfa.value = alfa; u.uFecha.value = fecha; u.uCurva.value = curva * 0.05; u.uCor.value.setRGB(...cor); u.uQuente.value.setRGB(...quente); }
  anda(dt) { this.u.uTempo.value = (this.u.uTempo.value + dt) % 1000; }
}
