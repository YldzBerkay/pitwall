import sys,os,json
from PIL import Image,ImageDraw,ImageFilter
K=json.load(open('durak.json')); AD=sys.argv[1]
import math
def aciklik(i,t,S):
    M,W2,Hh=5.1,2.25,2.75; y=math.radians(K['yaw']); f=195/math.tan(math.radians(K['hf']/2)); cx=float(t)*M+K['kam'][0]; cz=K['kam'][2]
    def g(x,h):
        dx,dz=x-cx,-cz; zc=dx*math.sin(y)-dz*math.cos(y); xc=dx*math.cos(y)+dz*math.sin(y); return xc,h-K['kam'][1],zc
    P=[g(i*M-W2,0),g(i*M+W2,0),g(i*M+W2,Hh),g(i*M-W2,Hh)]; Q=[]
    for a,b2 in zip(P,P[1:]+P[:1]):
        if a[2]>.2: Q.append(a)
        if (a[2]>.2)!=(b2[2]>.2): k=(.2-a[2])/(b2[2]-a[2]); Q.append(tuple(a[n]+(b2[n]-a[n])*k for n in range(3)))
    m=Image.new('L',(390*S,844*S),0)
    if len(Q)>2: ImageDraw.Draw(m).polygon([((195+f*q[0]/q[2])*S,(K['ufuk']*844-f*q[1]/q[2])*S) for q in Q],fill=255)
    return m
from PIL import ImageChops
def kare(t,S):
    W,H=390*S,844*S; n=f'raw/{AD}_{t}'
    o=lambda p:Image.open(p).convert('RGBA')
    g=Image.new('RGBA',(W,H)); d=ImageDraw.Draw(g); a,b=(18,34,44),(70,92,98); y1=int(H*K['ufuk'])
    for y in range(H): k=min(1,(y/y1))**1.6; d.line([(0,y),(W,y)],fill=tuple(int(a[i]+(b[i]-a[i])*k) for i in range(3))+(255,))
    g.alpha_composite(o(n+'_arka.png').resize((W,H)))
    H2=2*max(K['ufuk'],1-K['ufuk'])*844*S; ust=int(round(H2/2-K['ufuk']*844*S))
    def ar(i,p):
        f=f'{n}_ar{i}{p}.png'
        if os.path.exists(f):
            im=o(f).crop((0,ust,W,ust+H))
            if p=='ic': im.putalpha(ImageChops.multiply(im.getchannel('A'),aciklik(i,t,S)))
            g.alpha_composite(im)
    for i in range(4,-1,-1): ar(i,'ic')
    c=o(n+'_cephe.png').resize((W,H)); ark=o(n+'_arka.png').resize((W,H)); m=Image.new('RGBA',(W,H)); m.paste(ark,(0,0)); m.putalpha(c.getchannel('A')); g.alpha_composite(m)
    for i in range(4,-1,-1):
        ar(i,'dis')
    for i in range(4,-1,-1):
        f=f'{n}_ki{i}.png'
        if os.path.exists(f): g.alpha_composite(o(f).resize((W,H)))
    return g.convert('RGB')
if __name__=='__main__':
    Ts=sys.argv[2].split(','); S=int(sys.argv[3]); r=Image.new('RGB',(400*S*len(Ts),844*S))
    for i,t in enumerate(Ts): r.paste(kare(t,S),(i*400*S,0))
    r.save('k.jpg',quality=88)
