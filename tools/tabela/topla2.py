import json,os
from PIL import Image
O='/private/tmp/claude-501/s/953053732829/scratchpad/taze/tuval/raw/'; T='kestrel vespera rheinwerk solaris nordlys montclair albion kitsune erguvan prairie jaguare'.split(); K=json.load(open('olcu_k.json')); M=json.load(open('olcu_r.json'))
def al(p,out,f,q=86):  # f: kaynak noktayi carpan; ekrandaki yer metreyle yazilir
    im=Image.open(p).convert('RGBA'); bb=im.getchannel('A').point(lambda v:255 if v>6 else 0).getbbox(); w,h=im.size; c=im.crop(bb); c=c.resize((round(c.width*f),round(c.height*f)),Image.LANCZOS); c.save(f'up/{out}.webp',quality=q,method=6,alpha_quality=92); return bb,(w,h),round(os.path.getsize(f'up/{out}.webp')/1024)
for n in ['koro_'+t for t in T]+['sira_cordero','sira_benali','rakip_cok','sevinc_selin','sevinc_usta','defne','kerem','patron']:
    f=.42 if n.startswith('koro') else .62; bb,(w,h),kb=al(f'raw/{n}.png','r_'+n,f); k=K[n]; m=dict(x=round(bb[0]/1200,4),y=round(bb[1]/1200,4),w=round((bb[2]-bb[0])/1200,4),h=round((bb[3]-bb[1])/1200,4),kb=kb)
    if k.get('s'): m.update(lx=round(k['s'][0]-m['x'],4),ly=round(k['s'][1]-m['y'],4),a=round(-k['a']*57.2958,2),lw=k['l'][0],lh=k['l'][1])
    M['r_'+n]=m
for t in T:
    bb,(w,h),kb=al(O+f'car_{t}_on.png','r_car_'+t,.62,84); M['r_car_'+t]=dict(o=round((bb[2]-bb[0])/(bb[3]-bb[1]),4),kb=kb)
for n in ['marka','kapi','sehpa']: bb,(w,h),kb=al(f'raw/{n}.png','r_'+n,1); M['r_'+n]=dict(x=round(bb[0]/1200,4),y=round(bb[1]/1200,4),w=round((bb[2]-bb[0])/1200,4),h=round((bb[3]-bb[1])/1200,4),kb=kb)
json.dump(M,open('olcu_r.json','w')); print({k:v['kb'] for k,v in M.items() if 'koro' in k or 'car_' in k or k in('r_marka','r_kapi','r_sehpa')}); print(M['r_koro_albion'],M['r_sira_cordero'],M['r_marka'],M['r_kapi'],M['r_sehpa'])
