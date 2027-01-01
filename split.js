// Deler én lydfil i stems på brugerens egen computer. Kører for sig selv (Web Worker), så appen ikke fryser.
// 1) SCNet-large finder drums, bass, other og vocals. 2) Alt under 120 Hz i other hører til i bassen.
// 3) Trommerne deles i kick, snare og hats, fordi de samme slag går igen gennem hele sangen.
// Modellen: SCNet (c) 2024 starrytong, MIT. Segmenterne lægges sammen som i Music-Source-Separation-Training (c) 2024 Roman Solovyev, MIT. Se split-license.txt
'use strict';
const SR=44100,SEG=485100,NF=4096,HOP=1024,TF=476,BN=2049,STEP=Math.floor(SEG*.9),FADE=SEG/10|0;
function FFT(n){const c=new Float64Array(n/2),s=new Float64Array(n/2),rv=new Uint32Array(n);let b=Math.log2(n);for(let i=0;i<n/2;i++){c[i]=Math.cos(2*Math.PI*i/n);s[i]=Math.sin(2*Math.PI*i/n)}for(let i=0;i<n;i++){let r=0;for(let k=0;k<b;k++)r|=(i>>k&1)<<(b-1-k);rv[i]=r}
  return(re,im,inv)=>{for(let i=0;i<n;i++){const j=rv[i];if(j>i){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
    for(let h=1,st=n/2;h<n;h*=2,st/=2)for(let j=0,k=0;j<h;j++,k+=st){const wr=c[k],wi=inv?s[k]:-s[k];for(let a=j;a<n;a+=2*h){const d=a+h,xr=re[d]*wr-im[d]*wi,xi=re[d]*wi+im[d]*wr;re[d]=re[a]-xr;im[d]=im[a]-xi;re[a]+=xr;im[a]+=xi}}}}
const refl=(i,n)=>{if(n<2)return 0;const p=2*(n-1);i=((i%p)+p)%p;return i<n?i:p-i};
let sess=null,f4=null,gpu=false;const say=(k,v)=>postMessage({k,v});
async function segment(xl,xr){ // ét stykke på 11 sekunder gennem modellen
  f4??=FFT(NF);const P=NF/2,N=Math.max(SEG,(TF-1)*HOP),re=new Float64Array(NF),im=new Float64Array(NF),X=new Float32Array(4*BN*TF),q=BN*TF,at=(x,i)=>{i=refl(i,N);return i<SEG?x[i]:0};
  for(let t=0;t<TF;t++){const o=t*HOP-P;for(let i=0;i<NF;i++){const j=o+i;if(j>=0&&j<SEG){re[i]=xl[j];im[i]=xr[j]}else{re[i]=at(xl,j);im[i]=at(xr,j)}}f4(re,im);
    for(let f=0;f<BN;f++){const g=f?NF-f:0,a=re[f],b=im[f],c=re[g],d=im[g],k=f*TF+t;X[k]=(a+c)/128;X[q+k]=(b-d)/128;X[2*q+k]=(b+d)/128;X[3*q+k]=(c-a)/128}}
  const r=await sess.run({[sess.inputNames[0]]:new ort.Tensor('float32',X,[1,4,BN,TF])}),T=r[sess.outputNames[0]],z=T.data,out=[],M=(TF-1)*HOP+NF;
  if(gpu){let e=0,m=1e-6;for(let i=0;i<4*q;i+=7){const a=X[i],b=a-z[i]-z[4*q+i]-z[8*q+i]-z[12*q+i];m+=a*a;e+=b*b}if(!(e<.06*m+1e-3))throw Error('gpu')} // lægger de fire stems ikke op til originalen, regner grafikkortet forkert
  for(let s=0;s<4;s++){const L=new Float32Array(M),R=new Float32Array(M),b=s*4*q;
    for(let t=0;t<TF;t++){for(let f=0;f<BN;f++){const k=b+f*TF+t,lr=z[k],li=f&&f<P?z[q+k]:0,rr=z[2*q+k],ri=f&&f<P?z[3*q+k]:0;re[f]=lr-ri;im[f]=li+rr;if(f&&f<P){re[NF-f]=lr+ri;im[NF-f]=rr-li}}
      f4(re,im,true);const o=t*HOP;for(let i=0;i<NF;i++){L[o+i]+=re[i];R[o+i]+=im[i]}}
    const A=new Float32Array(SEG),B=new Float32Array(SEG);for(let i=0;i<SEG;i++){const j=i+P,c=Math.min(TF-1,Math.floor(j/HOP))-Math.max(0,Math.ceil((j-NF+1)/HOP))+1,g=64/NF/c;A[i]=L[j]*g;B[i]=R[j]*g}out.push([A,B])}
  T.dispose?.();return out}
async function four(l,r){const n=l.length;let mu=0,sq=0;for(let i=0;i<n;i++)mu+=(l[i]+r[i])/2;mu/=n;for(let i=0;i<n;i++)sq+=((l[i]+r[i])/2-mu)**2;const sd=Math.sqrt(sq/n)+1e-8,bd=SEG-STEP,wide=n>2*bd,pad=wide?bd:0,M=n+2*pad;
  const X=[l,r].map(x=>{const y=new Float32Array(M);for(let i=0;i<M;i++)y[i]=((wide?x[refl(i-pad,n)]:x[i])-mu)/sd;return y}),st=[];for(let s=0;;s+=STEP){st.push(s);if(s+SEG>=M)break}
  const O=Array.from({length:4},()=>[new Float32Array(n),new Float32Array(n)]),W=new Float32Array(n);
  for(let k=0;k<st.length;k++){say('p',{a:k,n:st.length});const s=st[k],len=Math.min(SEG,M-s),seg=X.map(x=>{const y=new Float32Array(SEG);for(let i=0;i<SEG;i++)y[i]=i<len?x[s+i]:len>SEG/2?x[s+refl(i,len)]:0;return y}),e=await segment(seg[0],seg[1]);
    for(let i=0;i<len;i++){const j=s+i-pad;if(j<0||j>=n)continue;let w=1;if(k&&i<FADE)w=i/(FADE-1);if(k<st.length-1&&i>=SEG-FADE)w=Math.min(w,(SEG-1-i)/(FADE-1));W[j]+=w;for(let c=0;c<4;c++){O[c][0][j]+=e[c][0][i]*w;O[c][1][j]+=e[c][1][i]*w}}}
  for(const o of O)for(const c of o)for(let i=0;i<n;i++)c[i]=W[i]>0?c[i]*sd/W[i]:0;return O}
function low(x,fc){ // dybt filter begge veje, så intet forskydes i tid
  const K=Math.tan(Math.PI*fc/SR),q=1/(1+Math.SQRT2*K+K*K),b=K*K*q,a1=2*(K*K-1)*q,a2=(1-Math.SQRT2*K+K*K)*q,n=x.length,y=new Float32Array(n);
  let u=0,v=0;for(let i=0;i<n;i++){const s=x[i],o=b*s+u;u=2*b*s-a1*o+v;v=b*s-a2*o;y[i]=o}u=v=0;for(let i=n-1;i>=0;i--){const s=y[i],o=b*s+u;u=2*b*s-a1*o+v;v=b*s-a2*o;y[i]=o}return y}
function drums(l,r,IT=12){const N=2048,H=512,F=N/2+1,TT=14,n=l.length,T=Math.ceil(n/H)+1,ft=FFT(N),w=new Float64Array(N),re=new Float64Array(N),im=new Float64Array(N),fr=k=>k*SR/N;for(let i=0;i<N;i++)w[i]=.5-.5*Math.cos(2*Math.PI*i/N);
  const load=t=>{const o=t*H-N/2;for(let i=0;i<N;i++){const j=o+i,g=w[i];if(j>=0&&j<n){re[i]=l[j]*g;im[i]=r[j]*g}else re[i]=im[i]=0}ft(re,im)};
  const V=new Float32Array(T*F);for(let t=0;t<T;t++){load(t);for(let f=0;f<F;f++){const g=f?N-f:0,a=re[f],b=im[f],c=re[g],d=im[g];V[t*F+f]=(Math.hypot(a+c,b-d)+Math.hypot(b+d,c-a))/4/1024}}
  const nov=([lo,hi])=>{const d=new Float32Array(T);let p=0;for(let t=0;t<T;t++){let s=0,c=0;for(let f=0;f<F;f++)if(fr(f)>=lo&&fr(f)<hi){s+=Math.log1p(200*V[t*F+f]);c++}s/=c;d[t]=t?Math.max(0,s-p):0;p=s}return d};
  const A=[[30,130],[180,3500],[7000,16000]].map(b=>{const d=nov(b),q=new Float32Array(T);let m=0,s=0;for(const v of d)m+=v;m/=T;for(const v of d)s+=(v-m)**2;const th=m+.8*Math.sqrt(s/T);for(let i=1;i<T-1;i++)if(d[i]>th){let x=0;for(let j=Math.max(0,i-5);j<Math.min(T,i+6);j++)x=Math.max(x,d[j]);if(d[i]>=x)q[i]=d[i]}return q});
  const am=A.map(q=>q.reduce((a,b)=>Math.max(a,b),0)+1e-9),near=(q,i)=>{let x=0;for(let j=Math.max(0,i-3);j<Math.min(T,i+4);j++)x=Math.max(x,q[j]);return x};
  let mx=0;for(let t=0;t<T;t++){let s=0;for(let f=0;f<F;f++)s+=V[t*F+f];mx=Math.max(mx,s)}
  const W=[0,1,2].map(j=>{const I=[];A[j].forEach((v,i)=>{if(v)I.push([i,[0,1,2].reduce((s,k)=>k===j?s:s+near(A[k],i)/am[k],0)])});I.sort((a,b)=>a[1]-b[1]||a[0]-b[0]);const x=new Float32Array(TT*F).fill(1e-6);let sum=0;
    for(const[i]of I.slice(0,Math.max(3,I.length/3|0)))for(let k=0;k<TT;k++){const t=Math.max(0,i-1)+k;if(t<T)for(let f=0;f<F;f++)x[k*F+f]+=V[t*F+f]}for(const v of x)sum+=v;
    for(let f=0;f<F;f++){const h=fr(f),g=[1/(1+(h/400)**4),1-1/(1+(h/120)**6),1-1/(1+(h/3000)**6)][j];for(let k=0;k<TT;k++)x[k*F+f]*=g/sum}return x});
  for(let j=0;j<3;j++)for(let t=0;t<T;t++)A[j][t]=A[j][t]/am[j]*mx*.5+1e-4*mx;
  const Q=new Float32Array(T*F),E=new Float32Array(F),tiny=mx*1e-7,rec=()=>{for(let t=0;t<T;t++){E.fill(1e-9);for(let j=0;j<3;j++){const w=W[j];for(let k=0;k<TT&&k<=t;k++){const a=A[j][t-k];if(a<tiny)continue;const o=k*F;for(let f=0;f<F;f++)E[f]+=a*w[o+f]}}const o=t*F;for(let f=0;f<F;f++)Q[o+f]=V[o+f]/E[f]}};
  for(let it=0;it<IT;it++){say('d',it/IT);rec();
    for(let j=0;j<3;j++){const w=W[j],ws=new Float64Array(TT);for(let k=0;k<TT;k++)for(let f=0;f<F;f++)ws[k]+=w[k*F+f];for(let t=0;t<T;t++){if(A[j][t]<tiny)continue;let u=0,d=1e-9;for(let k=0;k<TT&&t+k<T;k++){const o=k*F,p=(t+k)*F;let s=0;for(let f=0;f<F;f++)s+=w[o+f]*Q[p+f];u+=s;d+=ws[k]}A[j][t]*=u/d}}
    rec();for(let j=0;j<3;j++){const w=W[j],a=A[j];let z=1e-9;for(let k=0;k<TT;k++){E.fill(0);let d=1e-9;for(let t=k;t<T;t++){const g=a[t-k];d+=g;if(g<tiny)continue;const p=t*F;for(let f=0;f<F;f++)E[f]+=g*Q[p+f]}const o=k*F;for(let f=0;f<F;f++)z+=w[o+f]*=E[f]/d}for(let i=0;i<w.length;i++)w[i]/=z;for(let t=0;t<T;t++)a[t]*=z}}
  const O=[0,1,2].map(()=>[new Float32Array(n),new Float32Array(n)]),env=new Float32Array(n),Y=[E,new Float32Array(F),new Float32Array(F)],r2=new Float64Array(N),i2=new Float64Array(N);
  for(let t=0;t<T;t++){load(t);for(let j=0;j<3;j++){const y=Y[j],w=W[j];y.fill(1e-9);for(let k=0;k<TT&&k<=t;k++){const a=A[j][t-k];if(a<tiny)continue;const o=k*F;for(let f=0;f<F;f++)y[f]+=a*w[o+f]}for(let f=0;f<F;f++)y[f]=y[f]**1.6}
    for(let f=0;f<F;f++){const s=Y[0][f]+Y[1][f]+Y[2][f]+1e-30;for(let j=0;j<3;j++)Y[j][f]/=s}const o=t*H-N/2;
    for(let j=0;j<3;j++){const y=Y[j];for(let f=0;f<N;f++){const g=y[f<F?f:N-f];r2[f]=re[f]*g;i2[f]=im[f]*g}ft(r2,i2,true);const a=O[j][0],b=O[j][1];for(let i=Math.max(0,-o);i<N&&o+i<n;i++){a[o+i]+=r2[i]*w[i]/N;b[o+i]+=i2[i]*w[i]/N}}
    for(let i=Math.max(0,-o);i<N&&o+i<n;i++)env[o+i]+=w[i]*w[i]}
  for(const o of O)for(const c of o)for(let i=0;i<n;i++)c[i]/=env[i]||1;return O}
const pow=c=>{let s=0;for(const x of c)for(let i=0;i<x.length;i++)s+=x[i]*x[i];return 10*Math.log10(s/(2*c[0].length)+1e-14)};
onmessage=async({data:d})=>{try{
  importScripts(d.ort);ort.env.wasm.wasmPaths={mjs:d.mjs};ort.env.wasm.wasmBinary=d.wasm;ort.env.wasm.numThreads=self.crossOriginIsolated?d.threads:1;ort.env.logLevel='error';
  if(d.gpu&&navigator.gpu){const a=await navigator.gpu.requestAdapter({powerPreference:'high-performance'}).catch(()=>null);gpu=!!a&&!a.isFallbackAdapter&&!a.info?.isFallbackAdapter}
  sess=await ort.InferenceSession.create(new Uint8Array(d.model),{executionProviders:gpu?['webgpu','wasm']:['wasm'],enableCpuMemArena:false,enableMemPattern:false});d.model=d.wasm=null;say('ready',{gpu,threads:ort.env.wasm.numThreads});
  const mix=pow([d.l,d.r]),[dr,ba,ot,vo]=await four(d.l,d.r);await sess.release();sess=null;
  for(let c=0;c<2;c++){const b=low(ot[c],120);for(let i=0;i<b.length;i++){ba[c][i]+=b[i];ot[c][i]-=b[i]}}
  const quiet=x=>pow(x)<mix-42;if(quiet(vo))for(let c=0;c<2;c++)for(let i=0;i<vo[c].length;i++)ot[c][i]+=vo[c][i];
  const out=[];if(!quiet(dr)){say('d',0);const D=drums(dr[0],dr[1]);['Kick','Snare','Hats'].forEach((n,i)=>out.push([n,...D[i]]))}
  if(!quiet(ba))out.push(['Bass',...ba]);if(!quiet(ot))out.push(['Music',...ot]);if(!quiet(vo))out.push(['Vocals',...vo]);
  postMessage({k:'done',v:out},[...new Set(out.flatMap(o=>[o[1].buffer,o[2].buffer]))])}catch(e){postMessage({k:'err',v:String(e?.message||e)})}};
