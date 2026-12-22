import numpy as np;from PIL import Image,ImageFilter;import os,glob
from concurrent.futures import ProcessPoolExecutor
O=os.path.dirname(os.path.abspath(__file__))+'/../../assets/tex/';os.makedirs(O,exist_ok=True)
def noise(n,beta,seed,lo=1,hi=1e9,m=None):
  r=np.random.default_rng(seed);m=m or n;f=np.fft.fft2(r.standard_normal((n,m)));ky=np.fft.fftfreq(n)[:,None]*n;kx=np.fft.fftfreq(m)[None]*m;k=np.hypot(kx,ky);a=np.where((k>=lo)&(k<=hi),1/np.maximum(k,1)**beta,0);x=np.fft.ifft2(f*a).real;return (x-x.mean())/x.std()
def sm(x,a,b):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def blur(a,r):  # wrap
  n,m=a.shape;ky=np.fft.fftfreq(n)[:,None];kx=np.fft.fftfreq(m)[None];return np.fft.ifft2(np.fft.fft2(a)*np.exp(-2*(np.pi*r)**2*(kx**2+ky**2))).real
def norm(h,s):
  dx=(np.roll(h,-1,1)-np.roll(h,1,1))*s;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*s;l=np.sqrt(dx*dx+dy*dy+1);return np.stack([-dx/l,dy/l,1/l],-1)*.5+.5
def save(a,fn,q=84,sz=None):
  im=Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8))
  if sz:im=im.resize(sz,Image.LANCZOS)
  im.save(O+fn+'.webp',quality=q,method=5)
def L(fn):return np.asarray(Image.open('raw/'+fn+'.png').convert('RGB'),np.float32)/255
def facade(k):
  c=L('f_'+k+'_c');h=L('f_'+k+'_h')[...,0];m=L('f_'+k+'_m');n=c.shape[0];wall=1-sm(m[...,0],.1,.4)
  g=noise(n,1.6,3);f=noise(n,.5,4,20);st=noise(n,1.2,5);st=np.roll(st,0)
  # aliran kotoran vertikal
  v=noise(n,1.0,6,1,400);F=np.fft.fft2(v);ky=np.abs(np.fft.fftfreq(n)[:,None]*n);v=np.fft.ifft2(F*np.exp(-(ky/3.)**2)).real;v/=v.std()
  ledge=sm(h,.68,.76);drip=np.zeros_like(h);x=ledge.copy()
  for i in range(110):x=np.roll(x,1,0)*.972;drip=np.maximum(drip,x*(1-ledge))
  drip*=sm(v,-.6,1.4)
  ao=np.clip(1-3.2*np.clip(blur(h,10)-h,0,1)-1.6*np.clip(blur(h,30)-h,0,1),.35,1)
  t=1+wall*(.055*g+.03*f+.05*v)-wall*.38*drip
  spot=sm(g,1.2,2.1)*wall*(.16 if k!='brick' else .1)
  c=c*(t*ao)[...,None];c=c*(1-spot[...,None])+spot[...,None]*np.array([.62,.55,.45])
  d=np.array([1.02,1,.95]);c=c*(1-wall[...,None])+c*d*wall[...,None]
  save(c,'f_'+k+'_c',82);hh=h+wall*(f*.006+g*.004);save(norm(hh,5.5 if k!='brick' else 4),'f_'+k+'_n',82)
  rg=np.clip(m[...,1]+.03*g,0.05,1);save(np.stack([m[...,0],rg,np.zeros_like(rg)],-1),'f_'+k+'_m',80,(512,512))
def atlas(k,sz=None):
  c=L(k+'_c');
  if k=='shops':
    l=(c@np.array([.3,.59,.11]))[...,None];ch=(c.max(-1)-c.min(-1))[...,None];q=np.where(ch>.38,(.38+(ch-.38)*.22)/np.maximum(ch,1e-3),1);c=(l+(c-l)*q)*np.where(ch>.38,.9,1)
  h=L(k+'_h')[...,0];m=L(k+'_m');n,w=h.shape;g=noise(n,1.5,8,m=w);f=noise(n,.4,9,30,m=w);sh=1-sm(m[...,0],.2,.6)
  ao=np.clip(1-2.4*np.clip(blur(h,9)-h,0,1)-1.2*np.clip(blur(h,34)-h,0,1),.4,1);c=c*(ao*(1+sh*(.07*g+.03*f)))[...,None]
  save(c,k+'_c',84,sz);save(norm(h+sh*f*.005,4),k+'_n',78,(w//2,n//2));save(np.stack([m[...,0],np.clip(m[...,1]+.03*g,.05,1),m[...,2]*0],-1),k+'_m',78,(w//2,n//2))
def ground(_):
  n=1024
  # aspal
  a=noise(n,1.7,11);b=noise(n,.15,12,60);d=noise(n,1.1,13,3,60);w=noise(n,1.4,14,2)
  cr=np.minimum(np.abs(noise(n,1.9,15,2)),np.abs(noise(n,1.8,16,3)));crack=(1-sm(cr,.0,.02))*sm(noise(n,2,17),.3,1.1)
  v=.30+.022*a+.045*b*.6+.02*d;rep=np.zeros((n,n));rep[180:420,90:330]=1;rep[640:760,560:940]=1;rep=np.clip(blur(rep,2),0,1);v=v-.05*rep;oil=sm(w,1.1,2.4)*.10;v=v-oil-crack*.16
  col=np.stack([v*1.03,v*.985,v*.93],-1);dust=sm(a,-.2,2.2)[...,None]*.24;col=col*(1-dust)+dust*np.array([.52,.45,.36]);save(col,'asphalt_c',84)
  save(norm(b*.011+d*.012-crack*.10,2.6),'asphalt_n',84);r=.86-.34*sm(w,.7,2)-.12*rep+.03*b;save(np.stack([r*0,np.clip(r,.2,1),r*0],-1),'asphalt_m',80,(512,512))
  # trotoar 4m = 10 ubin
  y,x=np.mgrid[0:n,0:n];T=n/10;u=x%T;vv=y%T;e=np.minimum(np.minimum(u,T-u),np.minimum(vv,T-vv));gr=sm(e,1.5,4.5);ix=(x//T).astype(int);iy=(y//T).astype(int);rn=np.random.default_rng(5).random((11,11))[iy,ix]
  red=((ix+iy)%5==0)|((ix-iy)%5==0);base=np.where(red[...,None],np.array([.60,.40,.32]),np.array([.70,.64,.54]));col=base*(.88+.2*rn+.05*a+.05*d+.05*b*.5)[...,None]*(.52+.48*gr)[...,None];gum=sm(noise(n,.9,20,12),2.5,2.9)[...,None];col=col*(1-gum*.45);save(col,'pave_c',84);save(norm(gr*.35+rn*.14+b*.02,2.5),'pave_n',82)
  # plester netral
  v=.80+.035*a+.02*d+.02*b;pe=sm(noise(n,1.8,21,2),1.25,1.6);col=np.stack([v,v*.985,v*.95],-1)*(1-.22*pe[...,None]);save(col,'plaster_c',82,(512,512));save(norm(b*.02+d*.05-pe*.22,1.6),'plaster_n',82,(512,512))
  # batu kapur 4m = 8 baris
  H=n/8;row=(y//H).astype(int);xo=(x+(row%2)*n/8)%n;W=n/4;cx=(xo//W).astype(int);uu=xo%W;vv=y%H;e=np.minimum(np.minimum(uu,W-uu),np.minimum(vv,H-vv));gr=sm(e,1,6);rn=np.random.default_rng(9).random((9,5))[row,cx];pit=sm(noise(n,.8,22,14),1.5,2.6)
  v=(.76+.13*rn+.045*a+.03*d+.018*b)*(.72+.28*gr)*(1-.18*pit);save(np.stack([v*1.02,v*.94,v*.80],-1),'stone_c',84);save(norm(gr*.5+rn*.25+d*.05+b*.02-pit*.3,2.4),'stone_n',84)
  # marmer 4m = 4 ubin
  T=n/4;u=x%T;vv=y%T;e=np.minimum(np.minimum(u,T-u),np.minimum(vv,T-vv));gr=sm(e,1,3);ve=1-sm(np.abs(noise(n,1.9,23,2)+.3*noise(n,1.2,24,6)),0,.09);rn=np.random.default_rng(3).random((5,5))[(y//T).astype(int),(x//T).astype(int)]
  v=(.90+.05*rn+.015*a-.10*ve)*(.80+.2*gr);save(np.stack([v,v*.99,v*.965],-1),'marble_c',84)
  # tanah/pasir & rumput
  v=.60+.05*a+.05*b+.03*d;save(np.stack([v*1.05,v*.90,v*.68],-1),'sand_c',82,(512,512));v=.30+.05*a+.10*b;save(np.stack([v*.82+.05*sm(a,0,2),v*1.12,v*.42],-1),'grass_c',84,(512,512))
  # air & derau awan
  w=noise(512,1.35,30,3,90)+.35*noise(512,.7,31,20,170);save(norm(w*.10,3.2),'water_n',90)
  q=lambda s,be,lo:np.clip(noise(512,be,s,lo)*.17+.5,0,1);save(np.stack([q(40,1.75,2),q(41,1.5,4),q(42,1.2,10)],-1),'noise',90)
def misc(_):
  im=Image.open('raw/leaf_c.png');a=np.asarray(im,np.float32)/255;al=a[...,3:]
  rgb=a[...,:3]*al;bl=np.asarray(Image.fromarray((np.concatenate([rgb,al],-1)*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(12)),np.float32)/255;fill=bl[...,:3]/np.maximum(bl[...,3:],.02);c=np.where(al>.5,a[...,:3],np.clip(fill,0,1)*.9+.01)
  Image.fromarray((np.concatenate([c,al],-1)*255).astype(np.uint8)).save(O+'leaf.webp',quality=84,method=5)
J=[(facade,k) for k in('mod','dt','brick','isl')]+[(atlas,'shops'),(atlas,'signs'),(atlas,'pattern'),(ground,0),(misc,0)]
def run(j):j[0](j[1]);return j[0].__name__,j[1]
if __name__=='__main__':
  with ProcessPoolExecutor(4) as e:
    for r in e.map(run,J):pass
  os.system('ls -la '+O+' | awk \'{print $5,$9}\' | tail -n +4 | tr "\\n" " "; du -sh '+O)
