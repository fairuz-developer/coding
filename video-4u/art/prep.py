"""Perbesar gambar (Lanczos + penajaman ringan) untuk dipakai mesin animasi."""
from PIL import Image, ImageFilter
import os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
os.makedirs('hi', exist_ok=True)

def tajam(im):
    if im.mode == 'RGBA':
        a = im.getchannel('A')
        rgb = im.convert('RGB').filter(ImageFilter.UnsharpMask(radius=1.4, percent=60, threshold=2))
        rgb.putalpha(a)
        return rgb
    return im.filter(ImageFilter.UnsharpMask(radius=1.4, percent=60, threshold=2))

for name, src in [('bg', 'raw/bg_kairo.png'), ('ibu', 'raw/ibu.png')]:
    im = Image.open(src).convert('RGB').resize((1350, 2400), Image.LANCZOS)
    tajam(im).save(f'hi/{name}.jpg', quality=94)
    if name == 'bg':
        im.filter(ImageFilter.GaussianBlur(9)).save('hi/bg_blur.jpg', quality=92)

for name in ['nara_sedih', 'nara_senang', 'wajah_sedih', 'wajah_senang', 'kurir_lompat', 'kurir_beri']:
    im = Image.open(f'{name}.png').convert('RGBA')
    im = im.resize((round(im.width * 1.5), round(im.height * 1.5)), Image.LANCZOS)
    tajam(im).save(f'hi/{name}.png')
Image.open('logo_4u.png').resize((814 * 2, Image.open('logo_4u.png').height * 2), Image.LANCZOS).save('hi/logo.png')
print(sorted(os.listdir('hi')))
