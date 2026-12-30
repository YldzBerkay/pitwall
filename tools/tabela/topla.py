# raw -> up: kirp, kucult, olcusunu yaz (ekran pt; kaynak 1200 nokta = 1 metre, ekranda 400 pt = 1 metre)
import json,os,sys
from PIL import Image
M=json.load(open('olcu_r.json')) if os.path.exists('olcu_r.json') else {}
def al(src,out,scale=1/3,crop=None,q=88,dpr=3,pad=2,mirror=False):
    im=Image.open(f'raw/{src}.png').convert('RGBA')
    if crop: im=im.crop(crop)
    W,H=im.size; bb=im.getchannel('A').point(lambda v:255 if v>6 else 0).getbbox(); bb=(max(0,bb[0]-pad),max(0,bb[1]-pad),min(W,bb[2]+pad),min(H,bb[3]+pad)); ox,oy=(crop or (0,0))[:2]; im=im.crop(bb)
    if mirror: im=im.transpose(Image.FLIP_LEFT_RIGHT)
    w,h=im.width*scale,im.height*scale; r=im.resize((max(1,round(w*dpr)),max(1,round(h*dpr))),Image.LANCZOS) if abs(scale*dpr-1)>.01 else im
    r.save(f'up/{out}.webp',quality=q,method=6,alpha_quality=92); M[out]=dict(x=round((bb[0]+ox)*scale,1),y=round((bb[1]+oy)*scale,1),w=round(w,1),h=round(h,1),kb=round(os.path.getsize(f'up/{out}.webp')/1024)); print(out,M[out])
import numpy as np
PLAKA=dict(albion='#D3EA5F',erguvan='#F7DCE9',vespera='#F1D09A',solaris='#FFDFA0')
def renk(f,hedef,mask):  # plaka yuzunun ortalama rengini hedefe tasir; isik, kenar, golge kalir
    im=Image.open(f).convert('RGBA'); a=np.array(im).astype(np.float32); x0,y0,x1,y1=[int(v) for v in (mask[0]*im.width,mask[1]*im.height,mask[2]*im.width,mask[3]*im.height)]; m=a[y0:y1,x0:x1,:3].reshape(-1,3); m=np.median(m,0); h=np.array([int(hedef[i:i+2],16) for i in (1,3,5)],np.float32)
    d=np.linalg.norm(a[...,:3]/np.maximum(1,a[...,:3].max(-1,keepdims=True))-m/m.max(),axis=-1); w=np.clip(1-(d-.16)/.12,0,1)[...,None]; b=np.clip(a[...,:3]*(h/m),0,255); a[...,:3]=a[...,:3]*(1-w)+b*w; Image.fromarray(a.astype(np.uint8),'RGBA').save(f,quality=90,method=6,alpha_quality=92)
for k in sys.argv[1:]:
    al(k+'_selin','r_selin_'+k); al(k+'_tabela','r_tabela_'+k,q=84); al(k+'_plaka','r_plaka_'+k); al(k+'_lolipop','r_lolipop_'+k); al(k+'_etiket','r_etiket_'+k)
    renk(f'up/r_plaka_{k}.webp',PLAKA[k],(.2,.3,.8,.8)); renk(f'up/r_lolipop_{k}.webp',PLAKA[k],(.3,.12,.7,.4)); renk(f'up/r_etiket_{k}.webp',PLAKA[k],(.4,.3,.8,.7))
    u=Image.open(f'raw/{k}_usta.png').convert('RGBA'); u.crop((150,150,870,870)).resize((528,528),Image.LANCZOS).save(f'up/r_usta_{k}.webp',quality=86,method=6); q=u.crop((816,140,1110,470)); q=q.crop(q.getchannel('A').point(lambda v:255 if v>6 else 0).getbbox()); q.save(f'up/r_kol_{k}.webp',quality=88,method=6)
    im=Image.open(f'raw/{k}_arka.png').convert('RGB'); im.save(f'up/r_arka_{k}.webp',quality=84,method=6); im=Image.open(f'raw/{k}_arka_bos.png').convert('RGB'); im.save(f'up/r_bos_{k}.webp',quality=80,method=6); print('arka',os.path.getsize(f'up/r_arka_{k}.webp')//1024,os.path.getsize(f'up/r_bos_{k}.webp')//1024)
al('kanca','r_kanca')
json.dump(M,open('olcu_r.json','w'))
