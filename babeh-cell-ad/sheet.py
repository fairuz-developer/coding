import sys
from PIL import Image
files=sys.argv[2:]; out=sys.argv[1]
ims=[Image.open(f).convert('RGB').resize((432,768)) for f in files]
cols=min(len(ims),4); rows=(len(ims)+cols-1)//cols
S=Image.new('RGB',(cols*432,rows*768))
for i,im in enumerate(ims): S.paste(im,((i%cols)*432,(i//cols)*768))
S.save(out)
