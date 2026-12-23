// Estúdio: luzes retangulares analíticas + ambiente procedural.
// As softboxes são resolvidas no shader (interseção raio/retângulo), então os reflexos
// têm paralaxe correta e podem ser animados sem recalcular o environment map.
import * as THREE from 'three';

export const N_LIGHTS = 6;
const v3 = () => Array.from({ length: N_LIGHTS }, () => new THREE.Vector3());

export const U = {
  uLP: { value: v3() },
  uLU: { value: v3() },
  uLV: { value: v3() },
  uLC: { value: v3() },
  uLS: { value: new Float32Array(N_LIGHTS) },
  uEnvDiff: { value: 1 },
  uEnvSpec: { value: 0.3 },
  uFill: { value: 1 },
  uRefl: { value: 0 },
  uEnvTint: { value: new THREE.Color(1, 1, 1) },
  uCabin: { value: 1 },
  uCabinFill: { value: 1.6 },
};

export class Softbox {
  constructor(i, { pos, u, v, color = 0xffffff, power = 0, soft = 0.02 }) {
    this.i = i;
    this.color = new THREE.Color(color);
    this.power = power;
    this.pos = U.uLP.value[i].set(...pos);
    this.u = U.uLU.value[i].set(...u);
    this.v = U.uLV.value[i].set(...v);
    U.uLS.value[i] = soft;
  }
  sync() {
    U.uLC.value[this.i].set(this.color.r, this.color.g, this.color.b).multiplyScalar(this.power);
  }
}

// tom e cor de tela. No reflexo do piso isto fica para depois, então a mesma peça usa o mesmo programa nas duas passadas
export const TONE = /* glsl */ `
vec3 neutral(vec3 c){ float x=min(c.r,min(c.g,c.b)), o=x<.08?x-6.25*x*x:.04; c-=o; float p=max(c.r,max(c.g,c.b)); if(p<.76) return c; float n=1.-.0576/(p+.24-.76); c*=n/p; return mix(c,vec3(n),1.-1./(.15*(p-n)+1.)); }
vec3 toScreen(vec3 c){ return sRGBTransferOETF(vec4(neutral(c),1.)).rgb; }
`;

const GLSL_LIGHTS = /* glsl */ `
#define NL ${N_LIGHTS}
uniform vec3 uLP[NL]; uniform vec3 uLU[NL]; uniform vec3 uLV[NL]; uniform vec3 uLC[NL]; uniform float uLS[NL];
`;

const VERT_PARS = /* glsl */ `
attribute float _ao; uniform int uKind;
varying float vAO; varying vec3 vWPos; varying vec3 vLPos; varying vec3 vLit;
${GLSL_LIGHTS}
vec3 edgeF(vec3 a, vec3 b){ float c=clamp(dot(a,b),-.9999,.9999); vec3 k=cross(a,b); return k*(acos(c)/max(length(k),1e-5)); }
vec3 rectIrradiance(vec3 P, vec3 N){
  vec3 s=vec3(0.);
  for(int i=0;i<NL;i++){
    if(uLC[i].x+uLC[i].y+uLC[i].z<.0005) continue;
    vec3 c=uLP[i]-P, u=uLU[i], v=uLV[i];
    vec3 a=normalize(c-u-v), b=normalize(c+u-v), d=normalize(c+u+v), e=normalize(c-u+v);
    vec3 F=edgeF(a,b)+edgeF(b,d)+edgeF(d,e)+edgeF(e,a);
    if(dot(F,c)<0.) F=-F;
    s+=uLC[i]*max(0., dot(F,N)*.82+length(F)*.18)*.5;
  }
  return s;
}
`;

const FRAG_PARS = /* glsl */ `
${TONE}
varying float vAO; varying vec3 vWPos; varying vec3 vLPos; varying vec3 vLit;
${GLSL_LIGHTS}
uniform float uEnvDiff,uEnvSpec,uFill,uRefl; uniform vec3 uEnvTint; uniform float uCabin,uCabinFill,uBoost,uInside; uniform int uKind;
vec3 rectRadiance(vec3 P, vec3 R, float rough){
  vec3 s=vec3(0.);
  for(int i=0;i<NL;i++){
    vec3 u=uLU[i], v=uLV[i], n=cross(u,v);
    float dn=dot(R,n); dn=abs(dn)<1e-5?1e-5:dn;
    float t=dot(uLP[i]-P,n)/dn;
    vec3 h=P+R*t-uLP[i];
    float lu=length(u), lv=length(v);
    vec2 q=vec2(dot(h,u)/(lu*lu), dot(h,v)/(lv*lv));
    vec2 aa=min(fwidth(q),vec2(1.5));
    if(t>0.){
      float w=uLS[i]+rough*rough*t*1.35;
      vec2 k=vec2(w/lu,w/lv)+aa*.75;
      vec2 m=1.-smoothstep(1.-k,1.+k,abs(q));
      s+=uLC[i]*m.x*m.y/(max(1.,k.x)*max(1.,k.y));
    }
  }
  return s;
}
vec3 aoTint(float ao, vec3 al){ vec3 a=2.0404*al-.3324,b=-4.7951*al+.6417,c=2.7552*al+.6903; return max(vec3(ao),((ao*a+b)*ao+c)*ao); }
`;

const FRAG_LIGHT = /* glsl */ `
{
  float ao=vAO*mix(1.,uCabin,uInside);
  if(!gl_FrontFacing) ao*=.45;
  vec3 V=normalize(cameraPosition-vWPos);
  vec3 Nw=transformNormalByInverseViewMatrix(normal,viewMatrix);
  vec3 Rw=reflect(-V,Nw);
  float nv=saturate(dot(Nw,V));
  float so=saturate(pow(nv+ao,exp2(-16.*material.roughness-1.))-1.+ao);
  so=mix(so,ao*ao,.35);
  irradiance*=uEnvTint*uEnvDiff*mix(1.,uCabinFill,uInside); radiance*=uEnvTint*uEnvSpec*uBoost;
  irradiance+=vLit*uFill;
  radiance+=rectRadiance(vWPos,Rw,material.roughness);
  irradiance*=aoTint(ao,material.diffuseColor);
  radiance*=so;
  #ifdef USE_CLEARCOAT
    clearcoatRadiance*=uEnvTint*uEnvSpec;
    clearcoatRadiance+=rectRadiance(vWPos,Rw,material.clearcoatRoughness);
    clearcoatRadiance*=mix(1.,so,.85);
  #endif
}
`;

// Aplica o estúdio em um material físico. O que muda de uma peça para outra é número (uBoost, uInside, uKind), não código:
// peças com a mesma `key` dividem um só programa, e cada programa a mais custa uns 0,3 s na primeira visita pelo Safari
export function studio(mat, { uniforms = {}, color = '', pars = '', rough = '', after = '', output = '', vert = '', vertPars = '', cabin = false, boost = 1, kind = 0, key = '' } = {}) {
  mat.side = THREE.DoubleSide; const own = { uBoost: { value: boost }, uInside: { value: cabin ? 1 : 0 }, uKind: { value: kind } };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, uniforms, own);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}\n${vertPars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vert}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp_=modelMatrix*vec4(transformed,1.); vWPos=wp_.xyz; vLPos=transformed; vAO=_ao;
        vLit=rectIrradiance(vWPos, normalize(mat3(modelMatrix)*objectNormal));`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}\n${pars}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${color}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${rough}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${after}`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${FRAG_LIGHT}`);
    s.fragmentShader = s.fragmentShader.replace('#include <tonemapping_fragment>', 'if(uRefl<=0.) gl_FragColor.rgb=toScreen(gl_FragColor.rgb);').replace('#include <dithering_fragment>', 'if(uRefl>0.) gl_FragColor*=exp(-max(vWPos.y,0.)*uRefl);');
    if (output) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', output).replace('#include <premultiplied_alpha_fragment>', '');
  };
  mat.customProgramCacheKey = () => 'studio' + key; mat.userData.program = key; mat.userData.boost = own.uBoost;
  return mat;
}

// Ambiente: cúpula clara com faixa de horizonte (é ela que desenha a lateral do carro), já borrada para cada nível de aspereza.
// Um programa só, que compila junto com os do carro. O gerador do three monta três, um esperando o outro, e a tela para
const SIZE = 256, LODS = 6;
export class Ambient {
  constructor() {
    this.rt = new THREE.WebGLCubeRenderTarget(SIZE, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
    this.texture = this.rt.texture; this.texture.isPMREMTexture = true; for (let i = 0; i < LODS; i++) this.texture.mipmaps.push({ width: SIZE >> i, height: SIZE >> i });
    this.cube = new THREE.CubeCamera(1, 10, this.rt);
    this.box = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 5), new THREE.ShaderMaterial({
      side: THREE.BackSide, blending: THREE.NoBlending, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { a: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: /* glsl */ `
        varying vec3 d; uniform float a;
        float band(float x,float a,float b,float s){ return smoothstep(a-s,a+s,x)*(1.-smoothstep(b-s,b+s,x)); }
        float dome(vec3 n){
          float e=n.y; float az=atan(n.x,n.z);
          float sky=mix(.62,1.25,smoothstep(.02,.75,e));
          float floorL=mix(.60,.40,smoothstep(0.,-.8,e));
          float l=mix(floorL,sky,smoothstep(-.015,.02,e));
          l*=1.-.62*band(e,-.02,.13,.05);
          return l*(1.-.30*smoothstep(.55,1.,abs(cos(az)))*band(e,-.1,.6,.12));
        }
        void main(){
          vec3 n=normalize(d), t=normalize(cross(abs(n.z)<.999?vec3(0.,0.,1.):vec3(1.,0.,0.),n)), b=cross(n,t); float s=0., w=0.;
          if(a<.001){ s=dome(n); w=1.; }
          else for(int i=0;i<160;i++){ // espiral sobre o lóbulo GGX
            float x=(float(i)+.5)/160., p=float(i)*2.39996323, q=1./(1.-x+a*a*x), c=(1.-x-a*a*x)*q; if(c<=0.) break;
            s+=dome(n*c+(t*cos(p)+b*sin(p))*(2.*a*sqrt(x*(1.-x))*q))*c; w+=c;
          }
          gl_FragColor=vec4(s/w*vec3(1.,.995,.985),1.);
        }`,
    }));
  }
  compile(renderer) { renderer.setRenderTarget(this.rt); renderer.compile(this.box, this.cube.children[0]); renderer.setRenderTarget(null); }
  render(renderer) {
    const { rt, cube, box } = this;
    for (let i = 0; i < LODS; i++) { const r = 1 - Math.sqrt(1 - i / (LODS - 1)); box.material.uniforms.a.value = r * r; cube.activeMipmapLevel = i; rt.viewport.set(0, 0, SIZE >> i, SIZE >> i); cube.update(renderer, box); }
    box.geometry.dispose(); box.material.dispose();
  }
}
