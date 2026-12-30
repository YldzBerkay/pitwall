# src/*.dc.html -> project/ ; @@ad@@ yerine yuklenen resmin adresi
import re,json,glob,os,sys
m=json.load(open('blob.json')); miss=set()
for f in sorted(glob.glob('src/*.dc.html')):
    t=open(f,encoding='utf8').read()
    while re.search(r'/\*@inc (\w+)\*/',t):
      inc=re.search(r'/\*@inc (\w+)\*/',t).group(1); t=t.replace(f'/*@inc {inc}*/',open(f'src/{inc}.js',encoding='utf8').read().strip())
    t=t.replace('<!--@bas-->',open('src/bas.html',encoding='utf8').read().strip())
    t=t.replace('<!--@basr-->',open('src/bas_r.html',encoding='utf8').read().strip())
    TK='kestrel vespera rheinwerk solaris nordlys montclair albion kitsune erguvan prairie jaguare'.split()
    for n in ('koro','car'): t=t.replace('@@@'+n+'@@@',', '.join(f"{k}: '@@r_{n}_{k}@@'" for k in TK))
    if '@@@olcu_sonuc@@@' in t:
        O=json.load(open('olcu_r.json')); L=[]
        for n,ad,sira,cx,cy,S in (('r_sira_cordero','Cordero','8',112,212,335),('r_sira_benali','Benali','13',284,276,292)):
            q=O[n]; L.append(dict(ad=ad,sira=sira,x=cx-q['lx']*S,y=cy-q['ly']*S,w=q['w']*S,h=q['h']*S,lx=q['lx']*S,ly=q['ly']*S,lw=q['lw']*S,lh=q['lh']*S,a=q['a']))
        t=t.replace('@@@olcu_sonuc@@@',json.dumps(L))
    if '@@@olcu_lobi@@@' in t:
        O=json.load(open('olcu_r.json')); L=[]
        for i,n in enumerate(('montclair','kitsune','jaguare')):
            q=O['r_koro_'+n]; S=232; cx=66+i*129; L.append(dict(x=cx-q['lx']*S,y=26-q['ly']*S+[4,0,6][i],w=q['w']*S,h=q['h']*S,lx=q['lx']*S,ly=q['ly']*S,lw=q['lw']*S,lh=q['lh']*S,a=q['a']))
        t=t.replace('@@@olcu_lobi@@@',json.dumps(L))
    def r(k):
        n=k.group(1)
        if n not in m:
            miss.add(n); 
            if not any(os.path.splitext(x)[0]==n for x in os.listdir('up')): print('YOK',n,f)
        return m.get(n,'/_blob/_local_'+n)
    t=re.sub(r'@@(\w+)@@',r,t); open('project/'+os.path.basename(f),'w',encoding='utf8').write(t)
if miss: print('yuklenmemis:',sorted(miss))

L=open('project/RLobi.dc.html',encoding='utf8').read()
for i,n in ((1,'Kitsune'),(2,'Jaguare'),(3,'Montclair'),(4,'Bos')): open(f'project/RLobi{n}.dc.html','w',encoding='utf8').write(L.replace('const ILK = 0;',f'const ILK = {i};'))
