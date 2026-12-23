// Som feito na hora, um motor em cada ouvido: o V6 turbo no esquerdo, o elétrico no direito.
// V6: cada explosão é um pulso que passa pelo escapamento; queima = giro / 60 × 3. O turbo abafa a nota e sopra por cima,
// e quando o pé sai do acelerador a pressão que sobrou escapa. Elétrico: a nota sobe com a velocidade, sem degrau de marcha.
const WORKLET = /* js */ `
class MeioAMeio extends AudioWorkletProcessor {
  static get parameterDescriptors(){ return ['rpm','carga','vel','eletrico','vento','lado','motor','batida'].map((name)=>({name,defaultValue:0,minValue:-1,maxValue:20000})); }
  constructor(){ super(); const sr=sampleRate; this.ph=0; this.k=0; this.r=0; this.l=0; this.v=0; this.e=0; this.amp=[1,.93,1.05,.96,1.03,.9]; this.t=1; this.a=0; this.D=Math.round(sr*.0068); this.buf=new Float32Array(4096); this.w=0; this.lp=0; this.b=[0,0,0]; this.n1=0; this.n2=0; this.n3=0; this.sopro=0; this.alivio=0; this.pt=0; this.seed=7; this.p=[0,0,0,0]; this.vib=0; this.vt=0; this.v1=0; this.v2=0; this.rj=0; this.mo=0; this.ba=0; this.bp=0; }
  rnd(){ this.seed=(this.seed*16807)%2147483647; return this.seed/1073741823.5-1; }
  process(_,[out],P){ const L=out[0],R=out[1]||out[0],sr=sampleRate,T=6.283185307;
    const rpm=P.rpm[0],carga=P.carga[0],vel=P.vel[0],ele=P.eletrico[0],vto=P.vento[0],lado=P.lado[0],mot=P.motor[0],bat=P.batida[0];
    for(let i=0;i<L.length;i++){
      this.r+=(rpm-this.r)*.003; this.v+=(vel-this.v)*.0006; this.e+=(ele-this.e)*(ele>this.e?.0011:.0006); const la=this.l; this.l+=(carga-this.l)*.0016; const r=this.r,ld=this.l,x=Math.min(1,r/12000);
      this.ph+=r/60*3/sr; if(this.ph>=1){ this.ph-=1; this.k=(this.k+1)%6; this.t=0; this.a=this.amp[this.k]*(.35+.65*ld)*(1+this.rnd()*.06); }
      const t=this.t; this.t+=1/sr; const tau=.0013-.0006*x; const pulso=this.a*(Math.exp(-t/tau)*(1-Math.exp(-t/.00012))*1.6-Math.exp(-t/(tau*2.8))*.4*(1-Math.exp(-t/.0006)));
      const d=this.buf[(this.w-this.D)&4095]; this.lp+=(d-this.lp)*(.22+.2*x); const y=pulso-this.lp*.36; this.buf[this.w]=y; this.w=(this.w+1)&4095;
      const n=this.rnd(); this.n1+=(n-this.n1)*.3; this.n2+=(this.n1-this.n2)*.06; this.n3+=(n-this.n3)*.62;
      this.sopro+=((ld*x)-this.sopro)*.00005; if(carga<.1&&this.sopro>.18&&this.alivio<.01&&ld>.35){ this.alivio=1; }
      this.alivio*=.99993; this.pt+=(3300+5200*this.sopro)/sr; if(this.pt>1)this.pt-=1; const turbo=(this.n1-this.n2)*.34*this.sopro*this.sopro+Math.sin(this.pt*T)*.02*this.sopro;
      const valv=this.alivio>.01?(this.n3-this.n1)*.5*this.alivio*(.55+.45*Math.sin(this.alivio*150.)):0;
      const c=.09+.26*x+.12*ld; this.b[0]+=(y-this.b[0])*c; this.b[1]+=(this.b[0]-this.b[1])*c; const v6=Math.tanh(this.b[1]*(1.5+1.7*ld))*Math.min(1,r/900)*.62+turbo+valv*.5;
      const f=210+3500*Math.pow(Math.min(1,this.v),.8); this.vib+=5.3/sr; const g=f*(1+.0025*Math.sin(this.vib*T)); for(let j=0;j<4;j++){ this.p[j]+=g*[1,2.004,3.01,.5][j]/sr; if(this.p[j]>1)this.p[j]-=1; }
      const zu=(Math.sin(this.p[0]*T)*.5+Math.sin(this.p[1]*T)*.24+Math.sin(this.p[2]*T)*.1+Math.sin(this.p[3]*T)*.22)*(.92+.08*Math.sin(this.p[3]*T*2.)); const el=Math.tanh(zu*1.25)*this.e*.62;
      this.vt+=(vto-this.vt)*.0012; let ve=0; if(this.vt>.001){ const s=this.rnd(); this.v1+=(s-this.v1)*(.05+.16*this.vt); this.v2+=(this.v1-this.v2)*.02; this.rj+=.31/sr; ve=(this.v1-this.v2)*this.vt*(.85+.2*Math.sin(this.rj*T)+.14*Math.sin(this.rj*2.7*T)); }
      // coração: um baque grave, só do lado do piloto
      this.mo+=(mot-this.mo)*.0012; this.ba+=(bat-this.ba)*.004; this.bp+=(54+34*this.ba)/sr; if(this.bp>1)this.bp-=1; const tum=this.ba>.001?Math.tanh(Math.sin(this.bp*T)*this.ba*1.9)*.62:0, m=this.mo;
      L[i]=(v6*.95+el*.05)*m+tum+ve*(1-.55*Math.max(0,lado)); R[i]=(el*.95+v6*.05)*m+tum*.1+ve*(1+.55*Math.min(0,lado)); }
    return true; }
}
registerProcessor('meio-a-meio',MeioAMeio);`;

export async function monta(ctx) {
  const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' })); await ctx.audioWorklet.addModule(url); URL.revokeObjectURL(url);
  const node = new AudioWorkletNode(ctx, 'meio-a-meio', { numberOfInputs: 0, outputChannelCount: [2] });
  const hp = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 60, Q: 0.6 }), corpo = new BiquadFilterNode(ctx, { type: 'peaking', frequency: 320, Q: 0.8, gain: 4 }), ar = new BiquadFilterNode(ctx, { type: 'highshelf', frequency: 6000, gain: -8 });
  const len = Math.floor(ctx.sampleRate * 0.9), ir = new AudioBuffer({ length: len, numberOfChannels: 2, sampleRate: ctx.sampleRate });
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const t = i / ctx.sampleRate; lp += (Math.random() * 2 - 1 - lp) * (0.5 - 0.35 * (t / 0.9)); d[i] = lp * Math.exp(-t * 6) * Math.min(1, t / 0.01); } }
  const eco = new ConvolverNode(ctx, { buffer: ir }), molhado = new GainNode(ctx, { gain: 0.1 }), seco = new GainNode(ctx, { gain: 0.9 }), out = new GainNode(ctx, { gain: 0 }), comp = new DynamicsCompressorNode(ctx, { threshold: -14, ratio: 4, attack: 0.004, release: 0.18 });
  node.connect(hp).connect(corpo).connect(ar); ar.connect(seco).connect(comp); ar.connect(eco).connect(molhado).connect(comp); comp.connect(out).connect(ctx.destination);
  const p = (n) => node.parameters.get(n); return { node, out, rpm: p('rpm'), carga: p('carga'), vel: p('vel'), eletrico: p('eletrico'), vento: p('vento'), lado: p('lado'), motor: p('motor'), batida: p('batida') };
}

export class Som {
  constructor() { this.mudo = false; this.vol = 0; this.parado = 0; this.vento = 0; this.lado = 0; this.peito = 0; this.batida = 0; }
  // montar o áudio trava a página por um instante: acontece com a cortina fechada, e ele fica desligado até alguém tocar na página
  prepara() {
    const C = window.AudioContext || window.webkitAudioContext; if (this.ctx || !C) return;
    try { this.ctx = new C({ latencyHint: 'interactive' }); if (this.ctx.audioWorklet) monta(this.ctx).then((g) => (this.g = g)).catch(() => 0); } catch { this.ctx = null; }
  }
  // o navegador só deixa ligar o som dentro de um toque ou de uma tecla
  acorda() { if (this.mudo) return; this.prepara(); this.parado = 0; if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => 0); }
  silencia(on) { this.mudo = on; }
  anda({ rpm, carga, vel, eletrico, nivel }) {
    if (!this.g) return; const { g } = this, t = this.ctx.currentTime, v = this.mudo ? 0 : Math.max(nivel, this.peito, Math.min(1, this.vento * 3)); g.vento.setTargetAtTime(this.vento, t, 0.03); g.lado.setTargetAtTime(this.lado, t, 0.05); g.batida.setTargetAtTime(this.batida * this.peito, t, 0.006); g.motor.setTargetAtTime(v > 0.002 ? Math.min(1, nivel / v) : 0, t, 0.02);
    g.rpm.setTargetAtTime(rpm, t, 0.015); g.carga.setTargetAtTime(carga, t, 0.02); g.vel.setTargetAtTime(vel, t, 0.03); g.eletrico.setTargetAtTime(eletrico, t, 0.02); g.out.gain.setTargetAtTime(v * 0.6, t, v > this.vol ? 0.04 : 0.16); this.vol = v;
    // calado por uns segundos, o áudio dorme
    if (v < 0.002) { if (this.ctx.state === 'running' && ++this.parado > 200) this.ctx.suspend(); } else { this.parado = 0; if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => 0); }
  }
}
