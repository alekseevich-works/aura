import os, sys
from PIL import Image
src, dst, K = sys.argv[1], sys.argv[2], 16
os.makedirs(dst, exist_ok=True)
fr = lambda i: os.path.join(src, 'f%04d.png' % i)
for i in range(360):
    if i < K:
        x = (i + 0.5)/K; w = x*x*(3 - 2*x)                      # 0 -> 1: from the run-on frames into the opening frames
        a = Image.open(fr(360 + i)).convert('RGB'); b = Image.open(fr(i)).convert('RGB')
        Image.blend(a, b, w).save(os.path.join(dst, 'o%04d.png' % i))
    else:
        os.symlink(fr(i), os.path.join(dst, 'o%04d.png' % i))
print('ok')
