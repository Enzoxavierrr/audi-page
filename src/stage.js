// Palco: renderer, câmera em coordenadas orbitais, chão com sombra e reflexo.
// A tela pode mostrar dois mundos ao mesmo tempo, um de cada lado da linha: a mesma câmera e o mesmo carro, com outra luz e outro material.
import * as THREE from 'three';
import { U, Softbox, Ambient, TONE } from './studio.js';

const D2R = Math.PI / 180;

export class Stage {
  constructor(canvas, { reflections = true, maxDpr = 2 } = {}) {
    this.canvas = canvas;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' }));
    r.setClearColor(0x000000, 0);
    r.outputColorSpace = THREE.LinearSRGBColorSpace; // quem converte para a tela são os próprios materiais (TONE, em studio.js)
    this.maxDpr = maxDpr;
    this.scene = new THREE.Scene();
    this.ambient = new Ambient(); this.scene.environment = this.ambient.texture;
    this.camera = new THREE.PerspectiveCamera(20, 1, 0.05, 80);
    this.rig = { az: 90, el: 4, dist: 14, tx: 0, ty: 0.6, tz: 0, fov: 14, roll: 0, ox: 0, oy: 0 };
    this.nudge = { az: 0, el: 0 };
    this.shake = 0;
    this.lights = {
      top: new Softbox(0, { pos: [0, 3.4, 0], u: [1.25, 0, 0], v: [0, 0, 3.1], soft: 0.05 }),
      left: new Softbox(1, { pos: [-3.6, 1.9, 0], u: [0, 0.32, 0.1], v: [0, 0, 3.4], soft: 0.05 }),
      right: new Softbox(2, { pos: [3.6, 1.9, 0], u: [0, 0.32, -0.1], v: [0, 0, 3.4], soft: 0.05 }),
      front: new Softbox(3, { pos: [0, 1.5, -6.5], u: [2.4, 0, 0], v: [0, 0.45, 0], soft: 0.08 }),
      back: new Softbox(4, { pos: [0, 1.6, 6.5], u: [2.4, 0, 0], v: [0, 0.5, 0], soft: 0.08 }),
      line: new Softbox(5, { pos: [0, 2.6, 0], u: [0.025, 0, 0], v: [0, 0, 4.5], soft: 0.004 }),
    };
    this.floor = { shadow: 0.9, reflect: 0.12, fade: 2.4, blur: 2.2, pool: 0, poolColor: new THREE.Color(1, 1, 1) };
    this.withReflections = reflections;
    this.#buildFloor(); this.#buildMask();
    this.size = new THREE.Vector2();
  }

  #buildFloor() {
    const tex = new THREE.TextureLoader().load('assets/model/sombra.webp');
    tex.colorSpace = THREE.NoColorSpace;
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 6.4).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, premultipliedAlpha: true,
        uniforms: { t: { value: tex }, k: { value: 1 } },
        vertexShader: 'varying vec2 u; void main(){ u=vec2(position.x/3.2+.5, .5-position.z/6.4); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform sampler2D t; uniform float k; varying vec2 u;
          void main(){ float s=texture2D(t,u).r; vec2 e=smoothstep(vec2(0.),vec2(.14,.09),u)*smoothstep(vec2(0.),vec2(.14,.09),1.-u); s*=e.x*e.y; s=pow(s,1.15); gl_FragColor=vec4(0.,0.,0.,clamp(s*k,0.,1.)); }`,
      }),
    );
    this.shadow.position.y = 0.001; this.shadow.renderOrder = -2;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.vcam = new THREE.PerspectiveCamera();
    this.mirrorM = new THREE.Matrix4();
    this.mirror = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, premultipliedAlpha: true, toneMapped: false,
        uniforms: { t: { value: this.rt.texture }, m: { value: this.mirrorM }, k: { value: 0 }, b: { value: 2 }, px: { value: new THREE.Vector2() }, pool: { value: 0 }, pc: { value: new THREE.Color() }, c: { value: new THREE.Vector3() } },
        vertexShader: 'uniform mat4 m; varying vec4 q; varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; q=m*p; gl_Position=projectionMatrix*viewMatrix*p; }',
        fragmentShader: `uniform sampler2D t; uniform float k,b,pool; uniform vec2 px; uniform vec3 pc,c; varying vec4 q; varying vec3 w;
          float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
          ${TONE}
          void main(){
            vec2 uv=q.xy/q.w; vec4 s=vec4(0.); float a0=h(gl_FragCoord.xy)*6.283; float W=0.;
            for(int i=0;i<10;i++){ float r=sqrt((float(i)+.5)/10.), a=a0+float(i)*2.39996; vec2 o=vec2(cos(a),sin(a)*1.6)*r*b*px*5.; float g=1.-r*.55; s+=textureLod(t,uv+o,b)*g; W+=g; }
            s/=W; float a=max(s.a,1e-4); vec3 col=toScreen(s.rgb/a);
            vec3 V=normalize(c-w); float f=k*mix(.55,1.5,pow(1.-clamp(V.y,0.,1.),3.));
            vec2 d=w.xz/vec2(2.6,4.2); float p=pool*exp(-dot(d,d)*1.4);
            gl_FragColor=vec4(col*s.a*f+pc*p, s.a*f);
          }`,
      }),
    );
    this.mirror.renderOrder = -3;
    this.scene.add(this.mirror, this.shadow);
  }

  // Tampa invisível: escreve só profundidade, bem na frente da câmera, sobre o lado que não está sendo desenhado. A placa descarta
  // o que cai atrás dela antes de calcular a cor, então dois mundos custam quase o mesmo que um, e a borda sai suavizada como a do carro
  #buildMask() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24), 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex([0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7]);
    this.mask = new THREE.Mesh(g, new THREE.ShaderMaterial({ colorWrite: false, depthFunc: THREE.AlwaysDepth, side: THREE.DoubleSide, vertexShader: 'void main(){ gl_Position=vec4(position.xy,-.999,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(0.); }' }));
    this.mask.frustumCulled = false; this.mask.renderOrder = -100; this.mask.visible = false; this.scene.add(this.mask);
  }
  // corte: { x, y } em px e { ang } em graus a partir da vertical · lado 1 cobre a direita, -1 a esquerda · flip: o reflexo é espelhado na horizontal
  #cover(q, corte, lado, flip) {
    const p = this.mask.geometry.attributes.position; if (!corte) { for (let i = 0; i < 4; i++) p.setXY(q * 4 + i, 9, 9); p.needsUpdate = true; return; }
    const { x, y, ang } = corte, a = ang * D2R, R = this.w + this.h, dx = -Math.sin(a) * R, dy = Math.cos(a) * R, nx = Math.cos(a) * R * 2 * lado, ny = Math.sin(a) * R * 2 * lado;
    [[x - dx, y - dy], [x + dx, y + dy], [x - dx + nx, y - dy + ny], [x + dx + nx, y + dy + ny]].forEach(([X, Y], i) => p.setXY(q * 4 + i, ((X / this.w) * 2 - 1) * flip, 1 - (Y / this.h) * 2)); p.needsUpdate = true;
  }

  // h: altura do canvas · view: altura da composição. No celular a barra do navegador encolhe durante o scroll;
  // a cena é composta para a menor altura e o canvas só revela mais dela embaixo, sem pulo
  resize(w, h, view = h, dpr = Math.min(devicePixelRatio || 1, this.maxDpr)) {
    this.w = w; this.h = h; this.k = view / h; this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false);
    const k = 0.5 * dpr; this.rt.setSize(Math.max(4, Math.round(w * k)), Math.max(4, Math.round(h * k)));
    this.mirror.material.uniforms.px.value.set(1 / this.rt.width, 1 / this.rt.height);
    this.camera.aspect = w / view;
  }

  place() {
    const { rig, nudge, camera: c } = this; const az = (rig.az + nudge.az) * D2R, el = Math.max(-0.02, (rig.el + nudge.el) * D2R);
    const j = this.shake; const sx = j ? (Math.random() - 0.5) * j : 0, sy = j ? (Math.random() - 0.5) * j : 0;
    c.fov = rig.fov; const ce = Math.cos(el);
    // lock 1: o carro ocupa a mesma fração da largura em qualquer proporção de tela
    const dist = rig.dist * (1 + (Math.max(0.86, (rig.portrait ? 0.5 : 1.9) / c.aspect) - 1) * (rig.lock ?? 0));
    c.near = Math.max(Math.min(0.05, dist * 0.02), (dist - 3.2) * 0.12); // cresce com a distância: de longe, com o valor fixo, a pintura e o carbono logo abaixo dela se misturam em riscos
    c.position.set(rig.tx + Math.sin(az) * ce * dist + sx, rig.ty + Math.sin(el) * dist + sy, rig.tz + Math.cos(az) * ce * dist);
    // perto do zênite o "up" acompanha a órbita, senão a câmera gira sozinha
    const s = Math.sin(el); c.up.set(-Math.sin(az) * s, ce, -Math.cos(az) * s).normalize();
    c.lookAt(rig.tx + sx, rig.ty + sy, rig.tz); if (rig.roll) c.rotateZ(rig.roll * D2R);
    c.updateProjectionMatrix(); c.projectionMatrix.elements[8] += rig.ox; c.projectionMatrix.elements[9] += rig.oy;
    if (this.k < 1) { const e = c.projectionMatrix.elements; for (let i = 1; i < 16; i += 4) e[i] = e[i] * this.k + e[i + 2] * (1 - this.k); }
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.updateMatrixWorld();
  }

  #mirrorCamera() {
    const c = this.camera, v = this.vcam, n = V3a.set(0, 1, 0); const pos = V3b.setFromMatrixPosition(c.matrixWorld);
    const rot = M4a.extractRotation(c.matrixWorld); const look = V3c.set(0, 0, -1).applyMatrix4(rot).add(pos);
    v.position.set(pos.x, -pos.y, pos.z); v.up.set(0, 1, 0).applyMatrix4(rot).reflect(n); v.lookAt(look.x, -look.y, look.z); v.updateMatrixWorld();
    v.projectionMatrix.copy(c.projectionMatrix); v.projectionMatrix.elements[8] *= -1; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    this.mirrorM.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
  }

  // Compila os programas aos poucos. Todos na fila de uma vez ocupam a placa inteira: o navegador fica sem vaga para desenhar
  // a própria página e a tela para no meio do carregamento
  async compile(progress) {
    const r = this.renderer, all = r.info.programs, LIMIT = 3, busy = () => all.filter((p) => !p.isReady()).length, wait = () => new Promise((f) => setTimeout(f, 8));
    const parts = []; this.scene.traverse((o) => { if (o.material) parts.push(o); }); this.ambient.compile(r);
    for (const [i, o] of parts.entries()) { const n = all.length; r.compile(o, this.camera, this.scene); if (all.length > n) { progress(i / parts.length); while (!document.hidden && busy() >= LIMIT) await wait(); } }
    while (busy()) await wait(); progress(1);
  }

  // Cada programa ainda custa um pouco na estreia: entra um por quadro, num canto de 16 px, para nada na tela parar.
  // O que pesa é pintar a tela inteira várias vezes seguidas, e aqui só interessa que a placa conheça as peças
  async debut(next) {
    const r = this.renderer, was = [], by = { vazio: [] }; this.ambient.render(r); await next();
    this.scene.traverse((o) => { was.push([o, o.visible]); o.visible = true; const m = o.material; if (m) (by[m.userData.program || m.fragmentShader || m.type + !!m.map] ||= []).push(o); });
    const groups = Object.values(by), show = (list, on) => list.forEach((o) => (on ? o.layers.enable(0) : o.layers.disable(0))); groups.forEach((l) => show(l, false));
    for (const l of groups) { r.setViewport(0, 0, 16, 16); this.rt.viewport.set(0, 0, 16, 16); show(l, true); this.render(); show(l, false); await next(); }
    r.setViewport(0, 0, this.w, this.h); this.rt.viewport.set(0, 0, this.rt.width, this.rt.height);
    groups.forEach((l) => show(l, true)); was.forEach(([o, v]) => { o.visible = v; }); this.ready = true;
  }

  // lista: os mundos que dividem a tela, cada um { mundo, tampa }. O mundo arruma luz, material e peças no próprio `antes`.
  // tampa: até dois cortes, [corte, lado], que escondem o que não é dele: lado 1 esconde a direita do corte, -1 a esquerda
  render(lista = UM) {
    this.place(); const r = this.renderer, f = this.floor, u = this.mirror.material.uniforms, hide = this.noReflect || []; let refl = false;
    const luzes = () => Object.values(this.lights).forEach((l) => l.sync());
    const lados = (flip, cam, antes) => {
      r.clear(); lista.forEach(({ mundo: m, tampa = [] }, i) => {
        if (flip < 0 && m.semReflexo) return; if (i && tampa.length) r.clearDepth(); this.mask.visible = tampa.length > 0; for (const q of [0, 1]) this.#cover(q, tampa[q]?.[0], tampa[q]?.[1], flip);
        m.antes?.(); luzes(); antes(m); r.render(this.scene, cam);
      });
    };
    r.autoClear = false;
    if (this.withReflections && this.camera.position.y >= 0.03) for (const { mundo: m } of lista) { if (m.semReflexo) continue; m.antes?.(); refl ||= f.reflect > 0.004; }
    if (refl) {
      this.#mirrorCamera(); const was = hide.map((o) => o.visible); this.mirror.visible = this.shadow.visible = false; hide.forEach((o) => (o.visible = false));
      r.setRenderTarget(this.rt); lados(-1, this.vcam, () => { U.uRefl.value = f.fade; }); r.setRenderTarget(null); U.uRefl.value = 0; this.shadow.visible = true; hide.forEach((o, i) => (o.visible = was[i]));
    }
    lados(1, this.camera, (m) => {
      u.k.value = refl && !m.semReflexo ? f.reflect : 0; u.b.value = f.blur; u.pool.value = f.pool; u.pc.value.copy(f.poolColor); u.c.value.copy(this.camera.position);
      this.mirror.visible = u.k.value > 0 || f.pool > 0; this.shadow.visible = f.shadow > 0.004; this.shadow.material.uniforms.k.value = f.shadow;
    });
    this.mask.visible = false;
  }
}
const UM = [{ mundo: {} }];
const V3a = new THREE.Vector3(), V3b = new THREE.Vector3(), V3c = new THREE.Vector3(), M4a = new THREE.Matrix4();
export { U };
