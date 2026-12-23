// A plataforma: um aro fino com marcas, como o de um mostrador, que gira junto com o carro e conta que ele pode girar.
import * as THREE from 'three';

export class Prato {
  constructor() {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 6.6).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, premultipliedAlpha: true, toneMapped: false, uniforms: { uCor: { value: new THREE.Color() }, uAlfa: { value: 0 } },
      vertexShader: 'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 uCor; uniform float uAlfa; varying vec2 p;
        float faixa(float d, float l, float e){ return smoothstep(l+e,l,abs(d))*min(1.,l*2./e+.5); }
        void main(){ float r=length(p), e=fwidth(r)*1.1, a=atan(p.x,-p.y)/6.2831853+.5, n=a*72., q=abs(fract(n+.5)-.5)/72.*6.2831853*r, i=floor(n+.5), gr=step(.5,1.-mod(i,18.)), md=step(.5,1.-mod(i,6.));
          float aro=faixa(r-2.98,.006,e), fim=3.1+.05*md+.07*gr, m=faixa(q,.007+.008*gr,fwidth(p.x)+fwidth(p.y))*(.62+.38*max(md,gr))*smoothstep(3.04-e,3.04+e,r)*smoothstep(fim+e,fim-e,r);
          float k=max(aro*.8,m)*uAlfa; if(k<.003) discard; gl_FragColor=vec4(uCor*k,k); }`,
    }));
    this.mesh.position.y = 0.003; this.mesh.renderOrder = -1; this.mesh.visible = false; this.mesh.frustumCulled = false;
  }
  veste(alfa, cor, ang) { const m = this.mesh; m.visible = alfa > 0.004; if (!m.visible) return; m.material.uniforms.uAlfa.value = alfa; m.material.uniforms.uCor.value.setRGB(...cor); m.rotation.y = ang; }
}
