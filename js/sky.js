// Langit, matahari, waktu, dan pencahayaan lingkungan.
import { THREE, V3, U, lerp, clamp, smooth, FOG_PARS } from './core.js';
// jam: [zenit, horizon dingin(kabut), hangat(ke arah matahari), warna matahari, kuat matahari, kuat env, eksposur, kepekatan kabut]
const K = [
  [0, 0x050a18, 0x0f1a30, 0x1c2a48, 0x8fb0ff, .8, 1.0, 1.5, .0017],
  [5, 0x0a1430, 0x2a3452, 0x6b4a58, 0x8fb0ff, .7, .95, 1.4, .0019],
  [6.3, 0x34588f, 0xa99aa6, 0xffa268, 0xff9a5c, 1.9, .75, 1.12, .0024],
  [7.6, 0x3a74bd, 0xb4c2cc, 0xffdcae, 0xffd2a0, 3.5, .90, .98, .0014],
  [12, 0x2f6fc4, 0xb3cbde, 0xe9ecee, 0xfff3e2, 4.6, 1.0, .84, .0010],
  [15.6, 0x3a72bb, 0xbcc8cf, 0xffe3b6, 0xffe0b4, 4.1, .95, .90, .0011],
  [17.2, 0x41699f, 0xc3a99b, 0xffb066, 0xffae62, 3.7, .84, 1.0, .0015],
  [17.75, 0x43548f, 0xb98993, 0xff8a45, 0xff8440, 2.9, .78, 1.08, .0015],
  [18.4, 0x2a3470, 0x7e5f86, 0xf0603f, 0xff6a3a, .7, .80, 1.25, .0016],
  [19.2, 0x0e1738, 0x2d2f56, 0x74405c, 0x9ab4ff, .6, .95, 1.45, .0017],
  [21, 0x050a18, 0x121c34, 0x22304c, 0x8fb0ff, .8, 1.0, 1.5, .0016],
  [24, 0x050a18, 0x0f1a30, 0x1c2a48, 0x8fb0ff, .8, 1.0, 1.5, .0017]];
const col = K.map(k => k.slice(1, 5).map(h => new THREE.Color(h)));
export class Sky {
  constructor(scene, renderer, q, noise) {
    this.scene = scene; this.r = renderer; this.t = 17.3; this.exposure = 1; this.last = -9;
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = q.shadow > 0; const s = this.sun.shadow; s.mapSize.set(q.shadow || 512, q.shadow || 512); this.ext = q.shadowR;
    Object.assign(s.camera, { left: -this.ext, right: this.ext, top: this.ext, bottom: -this.ext, near: 1, far: 420 }); s.bias = -.0004; s.normalBias = .06; s.radius = 2.2; scene.add(this.sun, this.sun.target);
    this.uz = { value: new THREE.Color() }; this.uc = { value: new THREE.Color() }; this.trueSun = { value: new V3() };
    const M = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { ...U, uZen: this.uz, uSunC: this.uc, uTrue: this.trueSun, tN: { value: noise } },
      vertexShader: 'varying vec3 vD;varying vec3 vFV;void main(){vD=position;vFV=vec3(0.);vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
      fragmentShader: `${FOG_PARS}
varying vec3 vD;uniform vec3 uZen,uSunC,uTrue;uniform sampler2D tN;
float cloud(vec2 p){float t=uTime*.0012;vec3 a=texture2D(tN,p*.22+t).rgb,b=texture2D(tN,p*.71-t*.6+.3).rgb,c=texture2D(tN,p*2.3+t*2.).rgb;return a.r*.62+b.g*.27+c.b*.13;}
float hash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
void main(){vec3 d=normalize(vD);float h=max(d.y,0.);vec3 hz=fogTint(normalize(vec3(d.x,max(d.y,.0)*.4,d.z)));
 float k=1.-exp(-h*4.2);vec3 c=mix(hz,uZen,pow(k,.8));float s=max(dot(d,uTrue),0.);
 c+=uSunC*(pow(s,420.)*1.2+pow(s,48.)*.22+pow(s,9.)*.10)*(1.-uNight);
 c+=uSunC*smoothstep(.99955,.99985,s)*26.*(1.-uNight)*smoothstep(-.02,.02,d.y);
 if(d.y>.015){vec2 p=d.xz/(d.y+.13);float n=cloud(p*.55),e=cloud(p*.55+uTrue.xz*.05);float m=smoothstep(.49,.70,n)*smoothstep(.015,.16,d.y);
  float lit=clamp((n-e)*5.+.55,0.,1.);vec3 cc=mix(mix(uFogCool,uZen,.45)*.75,uSunC*.42+uFogWarm*.55,lit);cc+=uSunC*pow(s,14.)*.55*(1.-m);cc=mix(cc,uZen*1.7+vec3(.006),uNight*.9);c=mix(c,cc,m*.78);
  if(uNight>.01){vec3 g=floor(d*190.);float st=step(.9972,hash(g))*smoothstep(.55,.1,length(fract(d*190.)-.5));c+=vec3(.9,.95,1.1)*st*uNight*(1.-m)*smoothstep(.05,.35,d.y)*(.6+.4*sin(uTime*2.+hash(g+3.)*40.));
   float mo=dot(d,normalize(vec3(-.52,.42,.36)));c+=vec3(1.5,1.45,1.3)*smoothstep(.99965,.99975,mo)*uNight*2.+vec3(.10,.12,.17)*pow(max(mo,0.),260.)*uNight;}}
 gl_FragColor=vec4(c,1.);}` });
    this.dome = new THREE.Mesh(new THREE.IcosahedronGeometry(10, 4), M); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    this.pm = new THREE.PMREMGenerator(renderer); this.envScene = new THREE.Scene(); this.envDome = new THREE.Mesh(this.dome.geometry, M); this.envDome.frustumCulled = false; this.envScene.add(this.envDome);
    const gm = this.ground = new THREE.MeshBasicMaterial({ color: 0x6b5b48 }); const gd = new THREE.Mesh(new THREE.CircleGeometry(60, 32), gm); gd.rotation.x = -Math.PI / 2; gd.position.y = -1.2; this.envScene.add(gd);
    this.cubeRT = new THREE.WebGLCubeRenderTarget(q.env || 128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cube = new THREE.CubeCamera(.5, 900, this.cubeRT);
    this.set(this.t);
  }
  set(t) {
    t = ((t % 24) + 24) % 24; this.t = t; let i = 0; while (K[i + 1][0] < t) i++; const a = K[i], b = K[i + 1], f = clamp((t - a[0]) / (b[0] - a[0])), A = col[i], B = col[i + 1];
    this.uz.value.lerpColors(A[0], B[0], f); U.uFogCool.value.lerpColors(A[1], B[1], f); U.uFogWarm.value.lerpColors(A[2], B[2], f); this.uc.value.lerpColors(A[3], B[3], f);
    this.sun.color.copy(this.uc.value); this.sunI = lerp(a[5], b[5], f) * 1.45; this.envI = lerp(a[6], b[6], f); this.exposure = lerp(a[7], b[7], f); U.uFogD.value = lerp(a[8], b[8], f);
    const an = (t - 6) / 12 * Math.PI, d = this.trueSun.value.set(Math.cos(an), Math.sin(an) * .82, .42 * Math.max(0, Math.sin(an)) + .015).normalize(); const day = t > 5.6 && t < 18.75;
    U.uNight.value = t < 12 ? 1 - smooth(5.4, 6.6, t) : smooth(18.1, 19.2, t);
    U.uSunDir.value.copy(d); this.lightDir = (this.lightDir || new V3()).copy(d); if (this.lightDir.y < .075) this.lightDir.setY(.075).normalize();
    if (!day) this.lightDir.set(-.52, .62, .36).normalize(); this.sun.intensity = this.sunI * (day ? smooth(-.03, .06, d.y) : 1); this.scene.environmentIntensity = this.envI;
  }
  follow(p) { // bayangan mengikuti pemain, digeser per-texel agar tak berkedip
    const s = this.sun, tx = 2 * this.ext / s.shadow.mapSize.x, z = this.lightDir, x = new V3(0, 1, 0).cross(z).normalize(), y = new V3().crossVectors(z, x); const c = p.clone();
    const a = Math.round(c.dot(x) / tx) * tx, b = Math.round(c.dot(y) / tx) * tx, k = c.dot(z); c.set(0, 0, 0).addScaledVector(x, a).addScaledVector(y, b).addScaledVector(z, k);
    s.target.position.copy(c); s.position.copy(c).addScaledVector(z, 220); s.target.updateMatrixWorld();
  }
  bakeSky() { const g = U.uFogCool.value; this.ground.color.setRGB(g.r * .42 + .01, g.g * .37 + .01, g.b * .31 + .01); const e = this.pm.fromScene(this.envScene, .02); this.env?.dispose(); this.env = e; this.scene.environment = e.texture; this.last = this.t; }
  // tangkap kota sungguhan sebagai pantulan (mobil & kaca memantulkan jalan di sekitar)
  bakeCity(pos, hide) {
    hide.forEach(o => { o.userData.v = o.visible; o.visible = false; }); this.cube.position.copy(pos); this.cube.update(this.r, this.scene); hide.forEach(o => { o.visible = o.userData.v; });
    const e = this.pm.fromCubemap(this.cubeRT.texture); this.env?.dispose(); this.env = e; this.scene.environment = e.texture; this.last = this.t;
  }
}
