"""Potong lembar karakter jadi satu file per pose, dan ambil logo dari poster."""
from PIL import Image, ImageFilter
import numpy as np, os, json

os.chdir(os.path.dirname(os.path.abspath(__file__)))

def pisah(sheet, names):
    im = Image.open(f'raw/{sheet}').convert('RGBA')
    a = np.array(im)[:, :, 3]
    cols = (a > 40).sum(axis=0)
    w = im.width
    lo, hi = int(w * .35), int(w * .65)
    cut = lo + int(np.argmin(cols[lo:hi]))
    for name, (x0, x1) in zip(names, [(0, cut), (cut, w)]):
        part = im.crop((x0, 0, x1, im.height))
        arr = np.array(part)
        arr[:, :, 3][arr[:, :, 3] < 12] = 0
        arr[arr[:, :, 3] == 0] = 0
        part = Image.fromarray(arr)
        box = part.getchannel('A').point(lambda v: 255 if v > 90 else 0).getbbox()
        box = (max(box[0]-8, 0), max(box[1]-8, 0), min(box[2]+8, part.width), min(box[3]+8, part.height))
        part = part.crop(box)
        part.save(f'{name}.png')
        print('  offset', name, x0 + box[0], box[1])
        print(name, part.size, 'cut', cut, 'gap pixels', int(cols[cut]))

pisah('nara_sheet.png', ['nara_sedih', 'nara_senang'])
pisah('nara_close.png', ['wajah_sedih', 'wajah_senang'])
pisah('kurir_sheet.png', ['kurir_lompat', 'kurir_beri'])

# Logo: latar krem poster dibuat transparan
# Poster asli pelanggan tidak disimpan di repo; logo_4u.png sudah jadi.
if os.path.exists('raw/poster-asli.jpg'):
    p = Image.open('raw/poster-asli.jpg').convert('RGB').crop((122, 40, 936, 328))
    arr = np.array(p).astype(np.float32)
    bg = np.median(np.concatenate([arr[:6].reshape(-1, 3), arr[-6:].reshape(-1, 3), arr[:, -6:].reshape(-1, 3)]), axis=0)
    d = np.sqrt(((arr - bg) ** 2).sum(axis=2))
    alpha = np.clip((d - 16) / 34, 0, 1)
    safe = np.maximum(alpha, 1e-3)[..., None]
    rgb = np.clip(bg + (arr - bg) / safe, 0, 255)
    alpha[:70, :46] *= np.clip((np.add.outer(np.arange(70)/70, np.arange(46)/46) - 1) * 4, 0, 1)
    H, Wd = alpha.shape
    yy, xx = np.mgrid[0:H, 0:Wd]
    alpha[(xx > 730) & (yy < 215)] = 0
    alpha[(xx < 150) & (yy < 45)] = 0
    alpha[xx > 800] = 0
    alpha[(xx > 690) & (yy < 90)] = 0
    logo = Image.fromarray(np.dstack([rgb, alpha * 255]).astype(np.uint8), 'RGBA')
    logo.save('logo_4u.png')
    print('logo', logo.size, 'bg', bg.round())
