# raw/u_*.png -> mobile/assets/board ve mobile/assets/stage/parts/team
import os,sys,glob
import numpy as np
from PIL import Image
D=os.path.dirname(os.path.abspath(__file__)); RAW=os.environ.get('OUT',D+'/raw'); M=D+'/../../mobile/assets'
os.makedirs(M+'/board',exist_ok=True); os.makedirs(M+'/stage/parts/team',exist_ok=True)
def f(n): return np.asarray(Image.open(f'{RAW}/{n}.png').convert('RGBA')).astype(np.float32)
def yaz(a,p,q=86): Image.fromarray(np.clip(a,0,255).astype(np.uint8),'RGBA').save(p,quality=q,method=6,alpha_quality=95)
def kutu(a): ys,xs=np.where(a[...,3]>8); return xs.min(),ys.min(),xs.max()+1,ys.max()+1
# taban = metal ve golge, _a = takim rengine boyanacak pay (T*a + taban*(1-a))
for n in ('tabela','plaka','etiket'):
    if not os.path.exists(f'{RAW}/u_{n}_k.png'): continue
    k,w=f(f'u_{n}_k'),f(f'u_{n}_w'); a=np.clip((w[...,:3]-k[...,:3]).mean(-1)/255,0,.97); al=np.maximum(k[...,3],w[...,3])
    if n!='tabela': a=np.clip(a/np.median(a[al>250])*.985,0,.985)      # plaka tam takim renginde dursun
    b=np.clip(k[...,:3]/(1-a[...,None]),0,255)
    x0,y0,x1,y1=kutu(np.dstack([b,al])); B=np.dstack([b,al])[y0:y1,x0:x1]; A=np.dstack([np.full(b.shape,255.),a*al])[y0:y1,x0:x1]; yaz(B,f'{M}/board/{n}.webp'); yaz(A,f'{M}/board/{n}_a.webp'); print(n,B.shape[1],B.shape[0])
if os.path.exists(f'{RAW}/u_kanca.png'):
    k=f('u_kanca'); x0,y0,x1,y1=kutu(k); yaz(k[y0:y1,x0:x1],f'{M}/board/kanca.webp'); print('kanca',x1-x0,y1-y0)
for p in sorted(glob.glob(f'{RAW}/u_p_*.png')):
    n=os.path.basename(p)[4:-4]; a=np.asarray(Image.open(p).convert('RGBA')).copy()
    if n.startswith('suspension'):      # on ve arka aks ayri durur: yakin olani asilir
        c=(a[...,3]>8).sum(0); e=np.where(c>0)[0]; b=np.split(e,np.where(np.diff(e)>3)[0]+1); k=max(b,key=lambda q:c[q].sum()); a[:,:k[0],3]=0; a[:,k[-1]+1:,3]=0
    x0,y0,x1,y1=kutu(a.astype(np.float32)); im=Image.fromarray(a[y0:y1,x0:x1]); im.thumbnail((600,420),Image.LANCZOS); im.save(f'{M}/stage/parts/team/{n}.webp',quality=80,method=6,alpha_quality=88)
