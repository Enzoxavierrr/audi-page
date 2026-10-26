// O que acende dentro do cockpit: a tela do volante, a barra de luzes de giro e a pista passando lá fora.
import * as THREE from 'three';

const PLANO = { transparent: true, depthWrite: false, toneMapped: false, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }, LUZES = 15;
const UV = 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';

export class Cabine {
  constructor(carro) {
    const V = carro.volante, coloca = (malha, y, z) => { malha.position.set(-V.position.x, y - V.position.y, z - V.position.z); malha.renderOrder = 9; malha.visible = false; V.add(malha); return malha; };
    // a tela também é dividida ao meio: a marcha fica na emenda, metade tinta, metade luz
    const c = document.createElement('canvas'); c.width = 768; c.height = 442; this.x = c.getContext('2d', { willReadFrequently: true }); this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.NoColorSpace; this.tex.anisotropy = 8;
    this.uT = { t: { value: this.tex }, k: { value: 0 } };
    this.tela = coloca(new THREE.Mesh(new THREE.PlaneGeometry(0.0945, 0.0544), new THREE.ShaderMaterial({ ...PLANO, uniforms: this.uT, vertexShader: UV, fragmentShader: 'uniform sampler2D t; uniform float k; varying vec2 u; void main(){ vec4 c=texture2D(t,u); vec2 e=smoothstep(vec2(0.),vec2(.012,.02),u)*smoothstep(vec2(0.),vec2(.012,.02),1.-u); float a=e.x*e.y*k; gl_FragColor=vec4(c.rgb*a,a); }' })), 0.6795, -0.3343);
    // luzes de giro: acendem da esquerda para a direita e piscam na hora de trocar a marcha
    this.uL = { n: { value: 0 }, k: { value: 0 }, pisca: { value: 0 } };
    this.giros = coloca(new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.03), new THREE.ShaderMaterial({ ...PLANO, uniforms: this.uL, vertexShader: UV, fragmentShader: `uniform float n,k,pisca; varying vec2 u;
      void main(){ vec2 p=(u-.5)*vec2(.13,.03); float passo=.094/${LUZES}., i=clamp(floor(p.x/passo+${(LUZES / 2).toFixed(1)}),0.,${LUZES - 1}.), cx=(i-${((LUZES - 1) / 2).toFixed(1)})*passo, d=length(p-vec2(cx,0.)), on=smoothstep(i,i+1.,n);
        float px=fwidth(p.x), bola=1.-smoothstep(.0021-px,.0021+px,d), g=length(p-vec2(clamp(p.x,-7.*passo,(n-8.)*passo),0.)), halo=exp(-g*g*60000.)*.42*min(n,1.); vec3 cor=mix(vec3(.96,.29,.02),vec3(1.,.93,.86),pisca); vec3 c=mix(vec3(.05,.045,.043),cor,on)*bola+cor*halo; float a=bola; gl_FragColor=vec4(c*k,a*k); }` })), 0.7155, -0.3322);
    this.#pista(carro.root); this.dito = ''; this.leds = carro.mat.leds; this.leds.emissive.set('#e64500'); this.leds.emissiveIntensity = 0;
  }

  // riscos no chão e no ar, sempre fugindo do mesmo ponto: o que fica atrás do pilar
  #pista(root) {
    const n = 150, p = new Float32Array(n * 4); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) { const chao = i < 95, lado = i % 2 ? 1 : -1; p.set([lado * (chao ? 2.3 + r() * r() * 16 : 3.5 + r() * 14), chao ? 0.01 : 0.5 + r() * r() * 6, r(), r()], i * 4); }
    p.set([-6, 0.01, -1, 0], 0); p.set([6, 0.01, -1, 0], 4); // as duas bordas da pista não correm: dão o rumo aos riscos
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('p', new THREE.InstancedBufferAttribute(p, 4)); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 90);
    this.uP = { uCor: { value: new THREE.Color() }, uAlfa: { value: 0 }, uAnda: { value: 0 }, uVel: { value: 0 }, uTela: { value: new THREE.Vector2(1, 1) }, uDpr: { value: 1 } };
    this.pista = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, premultipliedAlpha: true, uniforms: this.uP,
      vertexShader: `attribute vec4 p; uniform float uAnda,uVel,uDpr; uniform vec2 uTela; varying float vA,vL;
        void main(){ float fixo=step(p.z,-.5), z=mix(-76.+mod(p.z*74.+uAnda,74.),-1.6,fixo), c=mix((.5+p.w)*(.4+uVel*13.),74.,fixo); vec3 a=vec3(p.x,p.y,min(z,-1.6)), b=vec3(p.x,p.y,min(z,-1.6)-c); vec4 A=projectionMatrix*modelViewMatrix*vec4(a,1.), B=projectionMatrix*modelViewMatrix*vec4(b,1.);
          vec2 d=(B.xy/B.w-A.xy/A.w)*uTela; float l=length(d); d=l>1e-5?d/l:vec2(1.,0.); vec4 q=position.x<.5?A:B; float larg=uDpr*clamp(5.5/q.w,.5,2.6); q.xy+=vec2(-d.y,d.x)*position.y*larg/uTela*q.w; gl_Position=q; float zz=mix(a.z,b.z,position.x);
          vA=mix(smoothstep(-74.,-38.,zz)*smoothstep(0.,.1,uVel)*(.35+.65*p.w),smoothstep(-70.,-14.,zz)*.8*smoothstep(0.,.08,uVel),fixo); vL=position.y; }`,
      fragmentShader: 'uniform vec3 uCor; uniform float uAlfa; varying float vA,vL; void main(){ float a=vA*uAlfa*smoothstep(0.,.6,1.-abs(vL)); gl_FragColor=vec4(uCor*a,a); }' }));
    this.pista.frustumCulled = false; this.pista.renderOrder = -4; this.pista.visible = false; root.add(this.pista);
  }

  // k 0 a 1: quanto está aceso · cor: a tinta da pista neste mundo
  acende(k, cor) { const on = k > 0.004; this.tela.visible = this.giros.visible = this.pista.visible = on; if (!on) { this.leds.emissiveIntensity = 0; return; } this.uT.k.value = this.uL.k.value = this.uP.uAlfa.value = k; this.uP.uCor.value.setRGB(...cor); this.leds.emissiveIntensity = k * this.uL.pisca.value * 2.5; }
  mede(w, h, dpr) { this.uP.uTela.value.set(w * dpr, h * dpr).multiplyScalar(0.5); this.uP.uDpr.value = dpr; }

  anda(dt, { v, marcha, rpm, bateria }) {
    this.uP.uAnda.value = (this.uP.uAnda.value + (v / 3.6) * dt) % 74; this.uP.uVel.value = v / 340; this.uL.n.value = Math.min(LUZES, Math.max(0, ((rpm - 7600) / 3900) * LUZES)); this.fase = ((this.fase || 0) + dt) % 1; this.uL.pisca.value = rpm > 11450 && this.fase % 0.12 < 0.06 ? 1 : 0;
    const diz = [marcha || 'N', (Math.round(rpm / 100) / 10).toFixed(1).replace('.', ','), Math.round(bateria * 100)].join('|'); if (diz !== this.dito) { this.dito = diz; this.#desenha(...diz.split('|')); }
  }
  #desenha(marcha, giros, bateria) {
    const { x } = this, W = 768, H = 442, m = W / 2, lado = (fundo, tinta, x0) => { x.save(); x.beginPath(); x.rect(x0, 0, m, H); x.clip(); x.fillStyle = fundo; x.fillRect(0, 0, W, H); x.fillStyle = tinta; x.textBaseline = 'alphabetic'; x.textAlign = 'center'; x.font = '800 330px Zalando'; x.fillText(marcha, m, 338); x.font = '700 82px Zalando'; x.textAlign = 'left'; x.fillText(giros, 30, 108); x.textAlign = 'right'; x.fillText(bateria, W - 30, 108); x.font = '500 34px Zalando'; x.textAlign = 'left'; x.fillText('mil giros', 32, 156); x.textAlign = 'right'; x.fillText('% bateria', W - 32, 156); x.restore(); };
    lado('#d9d6d1', '#0c0b0b', 0); lado('#0c0b0b', '#ece8e2', m); x.fillStyle = '#e64500'; x.fillRect(m - 4, 0, 8, H); x.fillRect(W - 30 - (Number(bateria) / 100) * (m - 60), H - 40, (Number(bateria) / 100) * (m - 60), 14); this.tex.needsUpdate = true;
  }
}
