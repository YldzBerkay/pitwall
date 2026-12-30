import json
M=json.load(open('olcu_r.json')); K=dict(kestrel=(0,0),solaris=(1,0),rheinwerk=(2,0),vespera=(3,0),nordlys=(0,1),erguvan=(1,1),kitsune=(2,1),prairie=(0,2),jaguare=(1,2),albion=(2,2),montclair=(3,2))
S=203; rows=[(48,98),(97,98),(48,98)]; ly=[212,305,400]; out=[]
for k,(i,r) in K.items():
    m=M['r_koro_'+k]; x0,dx=rows[r]; cx=x0+dx*i; out.append(dict(k=k,r=r,x=round(cx-m['lx']*S,1),y=round(ly[r]-m['ly']*S+(i%2)*7,1),w=round(m['w']*S,1),h=round(m['h']*S,1),lx=round(m['lx']*S,1),ly=round(m['ly']*S,1),a=m['a'],lw=round(m['lw']*S,1),lh=round(m['lh']*S,1)))
open('src/koro.js','w').write('const KORO = '+json.dumps(out)+';')
