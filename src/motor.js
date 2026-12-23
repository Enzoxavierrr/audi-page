// A unidade de força, desenhada em linhas: o modelo do carro não traz uma. É um esquema, não uma cópia do motor da Audi.
// O que segue o regulamento de 2026: V6 a 90°, um turbo só, sem o gerador do turbo, e bateria e motor elétrico dentro da célula do
// piloto. A divisória entre a célula e o motor (DIVISA) é onde a linha para. Metros; z cresce para trás.
import * as THREE from 'three';
import { pele, traco, linhas, quinas, RAIO } from './raio.js';

export const DIVISA = 0.79;
const V = (x, y, z) => new THREE.Vector3(x, y, z), Q = Math.PI / 4, EIXO = 0.17, CIL = [0.92, 1.045, 1.17], PINO = [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3], MANIVELA = 0.034, BIELA = 0.112;
export const BAT = { z0: 0.14, z1: 0.56, y0: 0.1, y1: 0.3, x: 0.2 };

export class Motor {
  constructor() {
    this.root = new THREE.Group(); this.angulo = 0; this.rotor = 0;
    const casca = pele({ peso: 1, veu: 0.16 }), fina = pele({ peso: 0.45, veu: 0.05 }), quina = traco({ peso: 0.95, largura: 1.5 }), leve = traco({ peso: 0.45, largura: 1 });
    this.mat = { casca, fina, quina, leve };
    // o V6 é desenhado um quarto maior que o real, para dar para ver os pistões
    const v6 = (this.v6 = new THREE.Group()), F = 1.25; v6.scale.setScalar(F); v6.position.set(0, 0.09 - 0.09 * F, 0.83 - 0.83 * F); this.root.add(v6); this.eixoY = 0.09 + (EIXO - 0.09) * F;
    const poe = (g, { onde = v6, p = casca, l = quina, graus = 28 } = {}) => { const m = new THREE.Mesh(g, p); m.renderOrder = 6; m.frustumCulled = false; onde.add(m); if (l) { const t = new THREE.Mesh(quinas(g, graus), l); t.renderOrder = 7; t.frustumCulled = false; m.add(t); } return m; };
    const cil = (r, h, n = 24, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n, 1), emZ = (g) => g.rotateX(Math.PI / 2), caixa = (x, y, z) => new THREE.BoxGeometry(x, y, z);
    const tubo = (pts, r, n = 40, lados = 14) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal'), n, r, lados);
    const perfil = (pts, z0, z1) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); return new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false, steps: 1 }).translate(0, 0, z0); };

    // bloco: o cárter embaixo e as duas bancadas em V
    poe(perfil([[-0.1, 0.075], [0.1, 0.075], [0.135, 0.14], [0.06, 0.225], [0, 0.265], [-0.06, 0.225], [-0.135, 0.14]], 0.845, 1.255), { p: fina });
    const bancada = (s) => { const g = new THREE.Group(); g.position.set(0, EIXO, 0); g.rotation.z = -s * Q; v6.add(g); return g; };
    this.pistoes = []; this.bielas = []; this.faiscas = [];
    for (const s of [1, -1]) {
      const b = bancada(s), dz = s * 0.012;
      poe(caixa(0.125, 0.065, 0.4).translate(0, 0.272, 1.045 + dz), { onde: b, p: fina }); // cabeçote
      for (const x of [-0.034, 0.034]) poe(emZ(cil(0.024, 0.39, 18)).translate(x, 0.322, 1.045 + dz), { onde: b }); // comandos de válvula
      CIL.forEach((z, i) => {
        poe(cil(0.045, 0.135, 28).translate(0, 0.172, z + dz), { onde: b, l: leve });
        const p = poe(cil(0.041, 0.04, 28), { onde: b }); p.position.set(0, 0.2, z + dz); this.pistoes.push({ m: p, i, s });
        const h = poe(caixa(0.014, BIELA, 0.016), { onde: b, p: fina, l: leve }); h.position.z = z + dz; this.bielas.push({ m: h, i, s });
        const f = new THREE.Mesh(new THREE.SphereGeometry(0.034, 18, 12), pele({ peso: 1, veu: 1.6, quente: 1 })); f.position.set(0, 0.226, z + dz); f.renderOrder = 8; f.frustumCulled = false; b.add(f); this.faiscas.push({ m: f, i, s });
      });
      // três canos por lado, até o turbo
      CIL.forEach((z, i) => poe(tubo([[s * 0.255, 0.335, z], [s * 0.315, 0.31, z + 0.03], [s * 0.3, 0.27 + i * 0.012, z + 0.12], [s * 0.2, 0.31 + i * 0.02, 1.33], [s * 0.075, 0.4 + i * 0.012, 1.385]], 0.017, 44, 12), { l: null }));
      CIL.forEach((z) => poe(tubo([[s * 0.115, 0.435, z], [s * 0.07, 0.49, z], [s * 0.028, 0.53, z]], 0.018, 12, 12), { p: fina, l: null }));
    }
    poe(new THREE.CapsuleGeometry(0.058, 0.32, 8, 22).rotateX(Math.PI / 2).translate(0, 0.565, 1.045), { l: null }); // pulmão de admissão
    // virabrequim
    this.virabrequim = new THREE.Group(); this.virabrequim.position.y = EIXO; v6.add(this.virabrequim); poe(emZ(cil(0.017, 0.5, 14)).translate(0, 0, 1.05), { onde: this.virabrequim, l: leve });
    CIL.forEach((z, i) => { for (const d of [-0.026, 0.026]) { const c = emZ(cil(0.052, 0.012, 26)); c.scale(0.72, 1, 1).translate(0, -0.012, z + d).rotateZ(-PINO[i]); poe(c, { onde: this.virabrequim }); } });
    // turbo: turbina atrás, compressor na frente, o mesmo eixo
    const caracol = (z, r, t) => { poe(new THREE.TorusGeometry(r, t, 14, 36).translate(0, 0.43, z), { l: null }); poe(emZ(cil(r * 0.62, 0.05, 24, r * 0.4)).translate(0, 0.43, z), { p: fina, l: leve }); };
    caracol(1.43, 0.062, 0.026); caracol(1.325, 0.054, 0.022); this.eixoTurbo = new THREE.Group(); this.eixoTurbo.position.set(0, 0.43, 1.38); v6.add(this.eixoTurbo); for (let i = 0; i < 9; i++) poe(caixa(0.003, 0.04, 0.03).translate(0, 0.024, 0.05).rotateZ((i / 9) * Math.PI * 2), { onde: this.eixoTurbo, p: fina, l: leve });
    const raiz = this.root;
    poe(tubo([[0, 0.515, 1.6], [0, 0.51, 1.75], [0, 0.49, 2.0], [0, 0.47, 2.32]], 0.05, 30, 20), { onde: raiz }); // escapamento
    poe(tubo([[0, 0.95, 0.42], [0, 0.9, 0.75], [0, 0.8, 1.1], [0, 0.64, 1.36], [0, 0.53, 1.44]], 0.052, 40, 18), { onde: raiz, p: fina, l: null }); // ar da tomada até o compressor
    // câmbio e semieixos
    const cx = perfil([[-0.105, 0.09], [0.105, 0.09], [0.12, 0.2], [0.075, 0.33], [-0.075, 0.33], [-0.12, 0.2]], 1.4, 1.98), pos = cx.attributes.position; for (let i = 0; i < pos.count; i++) if (pos.getZ(i) > 1.9) { pos.setX(i, pos.getX(i) * 0.62); pos.setY(i, 0.22 + (pos.getY(i) - 0.22) * 0.8); } cx.computeVertexNormals(); poe(cx, { onde: raiz, p: fina });
    this.eixo = new THREE.Group(); this.eixo.position.y = 0.2; this.root.add(this.eixo); poe(emZ(cil(0.012, 0.5, 12)).translate(0, 0, 1.68), { onde: this.eixo, l: null }); [[1.48, 0.066], [1.54, 0.058], [1.6, 0.051], [1.66, 0.045], [1.72, 0.04], [1.85, 0.074]].forEach(([z, r]) => poe(emZ(cil(r, 0.022, 18)).translate(0, 0, z), { onde: this.eixo, graus: 12, l: leve }));
    for (const s of [1, -1]) poe(cil(0.013, 0.5, 12).rotateZ(Math.PI / 2 - s * 0.24).translate(s * 0.34, 0.3, 1.935), { onde: raiz, l: null });

    // lado elétrico: bateria em células, motor elétrico e os cabos de alta tensão
    const { z0, z1, y0, y1, x } = BAT, N = 8, fz = (z1 - z0) / N; poe(caixa(x * 2 + 0.03, y1 - y0 + 0.03, z1 - z0 + 0.03).translate(0, (y0 + y1) / 2, (z0 + z1) / 2), { onde: raiz, p: fina, l: leve });
    this.celula = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false, uniforms: { ...RAIO, uCarga: { value: 1 }, uZ: { value: new THREE.Vector2(z0, z1) } },
      vertexShader: 'varying float vZ; void main(){ vZ=(modelMatrix*vec4(position,1.)).z; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 uQuente; uniform float uAlfa,uCarga,uForca; uniform vec2 uZ; varying float vZ; void main(){ float t=(vZ-uZ.x)/(uZ.y-uZ.x), l=smoothstep(-.006,.006,t-(1.-uCarga)); float a=l*mix(.34,.62,uForca)*uAlfa; gl_FragColor=vec4(uQuente*a,a); }' });
    for (let i = 0; i < N; i++) for (const s of [1, -1]) { const g = caixa(x - 0.014, y1 - y0 - 0.014, fz - 0.012).translate((s * x) / 2, (y0 + y1) / 2, z0 + (i + 0.5) * fz); poe(g, { onde: raiz, p: this.celula, l: leve }); }
    this.eletrico = new THREE.Group(); this.eletrico.position.set(0, 0.185, 0.675); this.root.add(this.eletrico); poe(emZ(cil(0.084, 0.15, 36)).translate(0, 0.185, 0.675), { onde: raiz }); for (let i = 0; i < 12; i++) poe(caixa(0.012, 0.026, 0.12).translate(0, 0.056, 0).rotateZ((i / 12) * Math.PI * 2), { onde: this.eletrico, p: fina, l: leve }); poe(emZ(cil(0.034, 0.17, 20)), { onde: this.eletrico, l: null }); poe(emZ(cil(0.016, 0.13, 12)).translate(0, 0.185, 0.8), { onde: raiz, l: null });
    const cabo = pele({ peso: 0.9, veu: 0.3, quente: 0.85 }); for (const c of [-0.07, 0, 0.07]) poe(tubo([[c, 0.3, 0.46], [c, 0.36, 0.52], [c * 0.8, 0.35, 0.6], [c * 0.7, 0.27, 0.65]], 0.0085, 24, 8), { onde: raiz, p: cabo, l: null });
    // a divisória
    poe(caixa(0.5, 0.5, 0.006).translate(0, 0.33, DIVISA), { onde: raiz, p: fina, l: leve });

    // o caminho da força: da bateria até as rodas, com pulsos que correm
    const rota = [[0, 0.2, z0], [0, 0.2, 0.6], [0, 0.185, 0.7], [0, this.eixoY, 0.84], [0, this.eixoY, 1.36], [0, 0.2, 1.48], [0, 0.2, 1.9]], pares = [], s = []; const passa = (pts, a, b) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal'), n = 48; let u = c.getPointAt(0); for (let i = 1; i <= n; i++) { const w = c.getPointAt(i / n); pares.push(...u.toArray(), ...w.toArray()); s.push(a + ((b - a) * (i - 1)) / n, a + ((b - a) * i) / n); u = w; } };
    passa(rota, 0, 0.75); for (const l of [1, -1]) passa([[0, 0.2, 1.9], [l * 0.12, 0.25, 1.935], [l * 0.72, 0.3525, 1.9385]], 0.75, 1);
    this.fluxo = new THREE.Mesh(linhas(new Float32Array(pares), new Float32Array(s)), traco({ peso: 0, largura: 3.2, quente: 0, corre: 3.2 })); this.fluxo.renderOrder = 9; this.fluxo.frustumCulled = false; this.root.add(this.fluxo);
    this.gira(0);
  }
  carga(k) { this.celula.uniforms.uCarga.value = k; }
  // a: ângulo do virabrequim. O pistão desce e sobe pela geometria de verdade, e cada cilindro acende uma vez a cada duas voltas
  gira(a) {
    this.angulo = a; this.virabrequim.rotation.z = -a; this.eixo.rotation.z = -a * 0.5; this.eixoTurbo.rotation.z = a * 2.3; this.eletrico.rotation.z = -a * 1.5;
    const t = (i, s) => a + PINO[i] - s * Q; // ângulo do pino em relação à bancada
    const alto = (x) => MANIVELA * Math.cos(x) + Math.sqrt(BIELA * BIELA - (MANIVELA * Math.sin(x)) ** 2);
    for (const { m, i, s } of this.pistoes) m.position.y = alto(t(i, s)) + 0.05; for (const { m, i, s } of this.bielas) { const x = t(i, s), px = MANIVELA * Math.sin(x), py = MANIVELA * Math.cos(x), y = alto(x); m.position.x = px / 2; m.position.y = (py + y) / 2 + 0.02; m.rotation.z = Math.asin(px / BIELA); }
    const ordem = [0, 2, 4, 1, 3, 5]; this.faiscas.forEach(({ m }, k) => { const f = ((a / (4 * Math.PI) - ordem[k % 6] / 6) % 1 + 1) % 1, v = Math.exp(-f * 13); m.visible = v > 0.03; m.scale.setScalar(0.35 + 0.65 * v); m.material.uniforms.uVeu.value = 1.8 * v; m.material.uniforms.uPeso.value = v; });
  }
}
