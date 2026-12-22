from PIL import Image,ImageOps;import glob,os,sys
from concurrent.futures import ThreadPoolExecutor
D=os.path.dirname(os.path.abspath(__file__));R=os.environ.get('ROCKETBOX','Microsoft-Rocketbox').rstrip('/')+'/Assets/';O=D+'/../../assets/chars/'
C=dict(raka='Avatars/Adults/Male_Adult_10',fikri='Avatars/Adults/Male_Adult_17',syekh='Avatars/Adults/Male_Adult_15',aisyah='Avatars/Adults/Female_Adult_06',hassan='Avatars/Adults/Male_Adult_05',polisi='Avatars/Professions/Police_Male_05',abaya='Avatars/Adults/Female_Adult_10',m02='Avatars/Adults/Male_Adult_02',m03='Avatars/Adults/Male_Adult_03',m07='Avatars/Adults/Male_Adult_07',m08='Avatars/Adults/Male_Adult_08',m12='Avatars/Adults/Male_Adult_12',m20='Avatars/Adults/Male_Adult_20',m21='Avatars/Adults/Male_Adult_21',b06='Avatars/Professions/Business_Male_06',unta='Animals/Camel_OneHump_01',keledai='Animals/Donkey_Grey_01',kambing='Animals/Goat_White_01')
HERO={'raka','fikri','syekh','aisyah','hassan'}
def go(k):
  out=[]
  for f in sorted(glob.glob(R+C[k]+'/Textures/*.tga')):
    b=os.path.basename(f)[:-4];hero=k in HERO
    part='body' if 'body' in b else 'head' if 'head' in b else 'op' if ('opacity' in b or 'keff' in b) else 'body';typ='n' if 'normal' in b else 'c'
    im=Image.open(f);sz=(1024 if hero else 512) if typ=='c' else (1024 if hero else 512)
    if part=='op': sz=512
    if part!='op' or typ=='n': im=im.convert('RGB')
    im=im.resize((sz,sz*im.height//im.width),Image.LANCZOS);fn=f'{O}{k}_{part}_{typ}.webp';im.save(fn,quality=82 if typ=='c' else 80,method=5);out.append((os.path.basename(fn),im.mode,im.size,os.path.getsize(fn)//1024))
  return out
import sys
ks=sys.argv[1:] or list(C)
with ThreadPoolExecutor(4) as e:
  for r in e.map(go,ks):print(r)
