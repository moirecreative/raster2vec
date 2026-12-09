# Test images and small inputs for harden.ps1. Needs Pillow.
import os, sys
from PIL import Image, ImageDraw
out = sys.argv[1]
def face(w, h):
    im = Image.new('RGB', (w, h), (225, 215, 200))
    d = ImageDraw.Draw(im)
    d.ellipse((w * .2, h * .15, w * .8, h * .85), fill=(150, 110, 90))
    d.ellipse((w * .32, h * .35, w * .44, h * .45), fill=(20, 20, 20))
    d.ellipse((w * .56, h * .35, w * .68, h * .45), fill=(20, 20, 20))
    return im
Image.new('RGB', (1, 1), (90, 90, 90)).save(os.path.join(out, 'tiny.png'))
face(8000, 6000).save(os.path.join(out, 'big.jpg'), quality=70)
f = face(600, 800)
f.save(os.path.join(out, 'face.png'))
f.convert('L').save(os.path.join(out, 'grey.png'))
f.save(os.path.join(out, 'face.tif'))
f.save(os.path.join(out, 'face.psd')) if False else None
# Pillow can't write PSD, so a minimal flat one is written by hand.
import struct
w, h = 600, 800
rgb = f.convert('RGB').tobytes()
planes = b''.join(rgb[c::3] for c in range(3))
with open(os.path.join(out, 'face.psd'), 'wb') as p:
    p.write(b'8BPS' + struct.pack('>H', 1) + b'\0' * 6 + struct.pack('>HIIHH', 3, h, w, 8, 3))
    p.write(struct.pack('>I', 0) * 3)
    p.write(struct.pack('>H', 0) + planes)
head = '<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="300" height="400" viewBox="0 0 300 400"><rect id="r2vframe" x="0" y="0" width="300" height="400" fill="none" stroke="none"/>'
open(os.path.join(out, 'result.svg'), 'w').write(head + '<g fill="#102040"><path d="M 10 100 L 200 100 L 200 110 L 10 110 Z"/></g></svg>')
open(os.path.join(out, 'ink.svg'), 'w').write(head + '<g id="r2vink0x0"><g fill="#0080ff"><path d="M 10 100 L 200 100 L 200 110 L 10 110 Z"/></g></g></svg>')
open(os.path.join(out, 'sym.txt'), 'w').write('\n'.join('0 %d %d 0.5 0' % (200 + i % 10 * 20, 300 + i // 10 * 20) for i in range(60)))
