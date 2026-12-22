// autopilot untuk uji misi
export const BOT=`window.bot=(G,t)=>{const I=G.input,P=G.player,h=I.h;h.up=h.down=h.left=h.right=h.run=h.hand=h.horn=0;if(G.ui.cb){const bs=[...document.querySelectorAll('#cho button')];const ans=G.botAns||(()=>0);bs.length&&G.ui.cb(ans(bs.map(b=>b.lastChild.textContent)));return}
if(G.ui.endCred&&!document.getElementById('cred').classList.contains('hide')){G.ui.endCred();return}if(G.cine){if(Math.random()<.12)I.taps.add('act');return}
if(G.near&&G.near.pr===1&&Math.random()<.2){I.taps.add('act');return}
const g=G.nav.goal;if(!g){if(G.ui.c.objh&&/Turun/.test(G.ui.c.objh))I.taps.add('car');return}
const T=G.dir,c=P.car;if(!c&&g.of&&g.of.s&&!g.of.ai){if(P.near()===g.of){I.taps.add('car');return}}
if(c&&/Turun|Lari|Jalan ke|Cari|Bicara/.test(G.ui.c.objh||'')&&Math.hypot(g.x-P.x,g.z-P.z)<14){if(Math.abs(c.v)<3.5)I.taps.add('car');else h.down=1;return}
let tx=g.x,tz=g.z;const r=G.nav.route;if(r&&Math.hypot(g.x-P.x,g.z-P.z)>30){let k=G._k||0;if(G._r!==r){G._r=r;k=0}while(k<r.length-1&&Math.hypot(r[k][0]-P.x,r[k][1]-P.z)<(c?13:2.2))k++;G._k=k;tx=r[k][0];tz=r[k][1];
 if(c&&k>0){const a=r[k-1],b=r[k],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)||1;const w=Math.abs(b[1])<1&&Math.abs(a[1])<1?4.6:2.4;tx+=-dz/L*w;tz+=dx/L*w}}
const yaw=Math.atan2(tx-P.x,tz-P.z),D=Math.hypot(tx-P.x,tz-P.z);const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
if(!c){if(Math.abs(g.x-P.x)<7&&Math.abs(g.z-P.z)<60){tx=g.x;tz=g.z<-20&&P.z>-13&&Math.abs(g.x-P.x)>.7?P.z:g.z}const yaw2=Math.atan2(tx-P.x,tz-P.z);P.cy=yaw2;h.up=1;h.run=D>8?1:0;
 G._s=(G._s||0)+1;if(G._s%60===0){if(G._p&&Math.hypot(G._p[0]-P.x,G._p[1]-P.z)<.8){G._stuck=(G._stuck||0)+1;const s=G._stuck%2?1:-1;P.cy=yaw+s*1.4;G._sd=[s,40]}G._p=[P.x,P.z]}if(G._sd&&G._sd[1]-->0)P.cy=yaw+G._sd[0]*1.45;}
else{const e=wrap(yaw-c.yaw);G._s=(G._s||0)+1;if(G._s%50===0){if(G._p&&Math.hypot(G._p[0]-P.x,G._p[1]-P.z)<1.2&&D>5)G._rv=45,G._stuck=(G._stuck||0)+1;G._p=[P.x,P.z]}
 if(G._rv>0){G._rv--;h.down=1;h[e>0?'right':'left']=1;return}
 if(e>.06)h.left=1;if(e<-.06)h.right=1;const fin=Math.hypot(g.x-P.x,g.z-P.z);const vmax=g.of?(fin>22?24:12):fin<30?Math.max(2.4,fin*.42):Math.abs(e)>.5?6:D<28?9:18;
 let ob=99;for(const o of G.fleet.list){if(o===c||o.gone)continue;const dx=o.x-c.x,dz=o.z-c.z,f=dx*Math.sin(c.yaw)+dz*Math.cos(c.yaw),l=Math.abs(dx*Math.cos(c.yaw)-dz*Math.sin(c.yaw));if(f>0&&f<20&&l<1.7)ob=Math.min(ob,f-4)}const lim=Math.min(vmax,Math.max(0,ob*1.1));
 if(c.v<lim)h.up=1;else if(c.v>lim+1.5)h.down=1;if(g.of&&fin<16)h.horn=1}}`;
