// Rantai pasca-render sinematik: AO, bloom, berkas cahaya, DoF, tone-map & gradasi warna.
import { THREE, U } from './core.js';
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const HF = THREE.HalfFloatType;
export class Post {
  constructor(r, q) {
    this.r = r; this.q = q; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.tri = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.tri.frustumCulled = false; this.scene.add(this.tri);
    this.dof = 0; this.focus = 5; this.fade = 0; this.sunUV = new THREE.Vector3(); this.motion = 0; this.exposure = 1; this.hurt = 0;
    const S = (f, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false }); const v = x => ({ value: x });
    this.mDown = S(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float first;
      vec3 s(vec2 o){vec3 c=texture2D(t,vUv+o*px).rgb;if(first>.5){c=min(c,vec3(24.));c/=1.+max(c.r,max(c.g,c.b))*.12;}return c;}
      void main(){vec3 c=s(vec2(0.))*.125;c+=(s(vec2(-2.,-2.))+s(vec2(2.,-2.))+s(vec2(-2.,2.))+s(vec2(2.,2.)))*.03125;c+=(s(vec2(0.,-2.))+s(vec2(0.,2.))+s(vec2(-2.,0.))+s(vec2(2.,0.)))*.0625;c+=(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.125;gl_FragColor=vec4(c,1.);}`, { t: v(null), px: v(new THREE.Vector2()), first: v(0) });
    this.mUp = S(`varying vec2 vUv;uniform sampler2D t,b;uniform vec2 px;uniform float k;
      void main(){vec3 c=texture2D(t,vUv).rgb*4.;c+=(texture2D(t,vUv+vec2(px.x,0.)).rgb+texture2D(t,vUv-vec2(px.x,0.)).rgb+texture2D(t,vUv+vec2(0.,px.y)).rgb+texture2D(t,vUv-vec2(0.,px.y)).rgb)*2.;c+=texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv+vec2(-px.x,px.y)).rgb;gl_FragColor=vec4(mix(texture2D(b,vUv).rgb,c/16.,k),1.);}`, { t: v(null), b: v(null), px: v(new THREE.Vector2()), k: v(.6) });
    const DEP = 'uniform sampler2D tD;uniform float cn,cf;float dz(vec2 u){float d=texture2D(tD,u).x*2.-1.;return 2.*cn*cf/(cf+cn-d*(cf-cn));}';
    this.mAO = S(`varying vec2 vUv;${DEP}uniform vec2 px,pr;uniform float fr;
      vec3 P(vec2 u){float z=dz(u);return vec3((u*2.-1.)*pr*z,-z);}
      void main(){vec3 p=P(vUv);if(-p.z>140.){gl_FragColor=vec4(1.);return;}
       vec3 dx1=P(vUv+vec2(px.x,0.))-p,dx2=p-P(vUv-vec2(px.x,0.)),dy1=P(vUv+vec2(0.,px.y))-p,dy2=p-P(vUv-vec2(0.,px.y));
       vec3 n=normalize(cross(abs(dx1.z)<abs(dx2.z)?dx1:dx2,abs(dy1.z)<abs(dy2.z)?dy1:dy2));
       float a=6.2831*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),R=mix(.75,2.6,smoothstep(8.,60.,-p.z)),o=0.;float sr=R/(-p.z*pr.y)*.5;sr=min(sr,.16);
       for(int i=0;i<${q.ao || 8};i++){float f=(float(i)+.5)/${(q.ao || 8).toFixed(1)};float t=a+float(i)*2.39996;vec2 uv=vUv+vec2(cos(t)*pr.y/pr.x,sin(t))*sr*sqrt(f);vec3 v=P(uv)-p;float l=length(v)+1e-4;o+=max(0.,dot(v/l,n)-.10)*smoothstep(R,R*.3,l);}
       gl_FragColor=vec4(clamp(1.-o*2.5/${(q.ao || 8).toFixed(1)},0.,1.),-p.z/200.,0.,1.);}`, { tD: v(null), cn: v(.1), cf: v(1), px: v(new THREE.Vector2()), pr: v(new THREE.Vector2()), fr: v(0) });
    this.mBl = S(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;void main(){vec2 c=texture2D(t,vUv).rg;float s=0.,w=0.;for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){vec2 q=texture2D(t,vUv+vec2(float(i),float(j))*px).rg;float k=exp(-abs(q.g-c.g)*200./(c.g*200.*.06+.12));s+=q.r*k;w+=k;}gl_FragColor=vec4(s/w,c.g,0.,1.);}`, { t: v(null), px: v(new THREE.Vector2()) });
    this.mRay = S(`varying vec2 vUv;uniform sampler2D t,tD;uniform vec2 sun;uniform float k;void main(){vec2 d=(sun-vUv)/36.;vec2 u=vUv+d*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.0058))));float w=1.;vec3 c=vec3(0.);for(int i=0;i<36;i++){float s=step(.99999,texture2D(tD,u).x);c+=min(texture2D(t,u).rgb,vec3(6.))*s*w;w*=.95;u+=d;}gl_FragColor=vec4(c/36.*k,1.);}`, { t: v(null), tD: v(null), sun: v(new THREE.Vector2()), k: v(0) });
    this.mOut = S(`varying vec2 vUv;uniform sampler2D t,tB,tB0,tA,tR,tD;uniform float exp_,time,dof,foc,fade,cn,cf,ao,night,mb,asp,hurt;uniform vec2 px;
      float dz(vec2 u){float d=texture2D(tD,u).x*2.-1.;return 2.*cn*cf/(cf+cn-d*(cf-cn));}
      // AgX (Troy Sobotka), pendekatan Benjamin Wrensch
      vec3 agx(vec3 v){const mat3 m=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);v=m*v;v=clamp(log2(max(v,1e-10)),-12.47393,4.026069);v=(v+12.47393)/16.5;vec3 x2=v*v,x4=x2*x2;return 15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;}
      vec3 agxEnd(vec3 v){const mat3 m=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);return m*v;}
      vec3 px3(vec2 u){return min(texture2D(t,u).rgb,vec3(60.));}
      void main(){vec2 u=vUv,c=u-.5;float r2=dot(c,c);vec3 h;
       if(mb>.004){h=vec3(0.);for(int i=0;i<6;i++){float f=1.-mb*float(i)/6.*smoothstep(.02,.4,r2);h+=px3(.5+c*f);}h/=6.;}
       else{h=px3(u);${q.sharp ? 'vec3 b=(px3(u+vec2(px.x,0.))+px3(u-vec2(px.x,0.))+px3(u+vec2(0.,px.y))+px3(u-vec2(0.,px.y)))*.25;h=max(h+(h/(1.+h)-b/(1.+b))*.45*(1.+h),vec3(0.));' : ''}}
       ${q.ao ? 'float a=texture2D(tA,u).r;float lum=dot(h,vec3(.3,.6,.1));h*=mix(1.,mix(a,1.,smoothstep(.5,3.5,lum)*.6),ao);' : ''}
       if(dof>.01){float z=dz(u);float coc=clamp(abs(z-foc)/max(z,.1)*dof,0.,1.);if(z<foc)coc*=.6;h=mix(h,texture2D(tB0,u).rgb*1.02,smoothstep(.12,.75,coc));}
       vec3 b=texture2D(tB,u).rgb;h=mix(h,b,.055+.045*night)+b*(.03+.05*night);
       ${q.rays ? 'h+=texture2D(tR,u).rgb;' : ''}
       h*=exp_*1.62;h*=1.-r2*.55;vec3 k=agx(h);
       // "look": kontras + jenuh, bayangan toska, sorotan jingga
       float l=dot(k,vec3(.2126,.7152,.0722));k=pow(max(k,0.),vec3(1.10));k=mix(k,k*k*(3.-2.*k),.42);l=dot(k,vec3(.2126,.7152,.0722));k=l+(k-l)*1.42;k+=vec3(-.010,.004,.014)*(1.-smoothstep(0.,.4,l))+vec3(.020,.006,-.016)*smoothstep(.35,.95,l);
       k=agxEnd(k);k=clamp(k,0.,1.);
       float g=fract(sin(dot(gl_FragCoord.xy+mod(time,7.)*91.7,vec2(12.9898,78.233)))*43758.5453)-.5;k+=g*.022*(1.-l*.6);
       k=mix(k,k*vec3(1.2,.55,.5),hurt*smoothstep(.05,.5,r2));k*=1.-fade;gl_FragColor=vec4(k,1.);}`,
      { t: v(null), tB: v(null), tB0: v(null), tA: v(null), tR: v(null), tD: v(null), exp_: v(1), time: U.uTime, dof: v(0), foc: v(5), fade: v(0), cn: v(.1), cf: v(1), ao: v(1), night: U.uNight, mb: v(0), asp: v(1), hurt: v(0), px: v(new THREE.Vector2()) });
  }
  size(w, h) {
    this.w = w; this.h = h; const D = o => o?.dispose(); [this.rt, this.ao1, this.ao2, this.ray, ...(this.b || [])].forEach(D);
    const o = { type: HF, depthBuffer: false }; this.rt = new THREE.WebGLRenderTarget(w, h, { type: HF, samples: this.q.msaa }); this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.b = []; let x = w, y = h; for (let i = 0; i < this.q.bloom; i++) { x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); this.b.push(new THREE.WebGLRenderTarget(x, y, o)); }
    this.u = this.b.slice(0, -1).map(t => new THREE.WebGLRenderTarget(t.width, t.height, o)); const hw = w >> 1, hh = h >> 1; if (this.q.ao) { this.ao1 = new THREE.WebGLRenderTarget(hw, hh, o); this.ao2 = new THREE.WebGLRenderTarget(hw, hh, o); } if (this.q.rays) this.ray = new THREE.WebGLRenderTarget(w >> 2, h >> 2, o);
  }
  pass(m, rt) { this.tri.material = m; this.r.setRenderTarget(rt); this.r.render(this.scene, this.cam); }
  render(scene, cam) {
    const r = this.r; r.setRenderTarget(this.rt); r.render(scene, cam); const D = this.rt.depthTexture, u = this.mOut.uniforms;
    // rantai bloom
    let src = this.rt.texture, sw = this.w, sh = this.h; this.b.forEach((t, i) => { const m = this.mDown.uniforms; m.t.value = src; m.px.value.set(1 / sw, 1 / sh); m.first.value = i ? 0 : 1; this.pass(this.mDown, t); src = t.texture; sw = t.width; sh = t.height; });
    for (let i = this.b.length - 2; i >= 0; i--) { const m = this.mUp.uniforms, up = i === this.b.length - 2 ? this.b[i + 1] : this.u[i + 1]; m.t.value = up.texture; m.b.value = this.b[i].texture; m.px.value.set(1 / up.width, 1 / up.height); m.k.value = .62; this.pass(this.mUp, this.u[i]); }
    const pr = new THREE.Vector2(Math.tan(cam.fov * Math.PI / 360) * cam.aspect, Math.tan(cam.fov * Math.PI / 360));
    if (this.q.ao) { const m = this.mAO.uniforms; m.tD.value = D; m.cn.value = cam.near; m.cf.value = cam.far; m.px.value.set(1 / this.w, 1 / this.h); m.pr.value.copy(pr); this.pass(this.mAO, this.ao1); this.mBl.uniforms.t.value = this.ao1.texture; this.mBl.uniforms.px.value.set(1 / this.ao1.width, 1 / this.ao1.height); this.pass(this.mBl, this.ao2); u.tA.value = this.ao2.texture; }
    if (this.q.rays) { const s = this.sunUV.copy(U.uSunDir.value).multiplyScalar(500).add(cam.position).project(cam), vis = s.z < 1 && U.uSunDir.value.y > -.05 ? Math.max(0, 1 - Math.max(Math.abs(s.x), Math.abs(s.y)) * .62) : 0; const m = this.mRay.uniforms; m.t.value = this.b[1].texture; m.tD.value = D; m.sun.value.set(s.x * .5 + .5, s.y * .5 + .5); m.k.value = vis * .55 * (1 - U.uNight.value); this.pass(this.mRay, this.ray); u.tR.value = this.ray.texture; }
    u.t.value = this.rt.texture; u.tB.value = this.u[1].texture; u.tB0.value = this.u[0].texture; u.tD.value = D; u.exp_.value = this.exposure; u.dof.value = this.dof; u.foc.value = this.focus; u.fade.value = this.fade; u.cn.value = cam.near; u.cf.value = cam.far; u.mb.value = this.motion; u.hurt.value = this.hurt; u.px.value.set(1 / this.w, 1 / this.h); this.pass(this.mOut, null);
  }
}
