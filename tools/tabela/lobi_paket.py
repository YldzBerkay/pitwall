import sys; sys.argv=['x','y']
import birles as b
from PIL import Image
from concurrent.futures import ThreadPoolExecutor as E
def yol(i):
    r=Image.new('RGB',(2340,844))
    for k in range(1,7): r.paste(b.kare('%.3f'%(i+k/7),1),((k-1)*390,0))
    r.save(f'up/l_yol{i}.webp',quality=62,method=4)
with E(4) as e: list(e.map(yol,range(4)))
b.AD='e'
with E(5) as e: list(e.map(lambda t:b.kare(t,2).save(f'up/l_durak{t}.webp',quality=82,method=4),range(5)))
