# project/canvas.json uretir: yalniz diskte olan ekranlari listeler
import json,os
P=[{"id":"revize","name":"Revize"},{"id":"lobikarsi","name":"Lobi, önce ve sonra"},{"id":"secilen","name":"İlk hâl"},{"id":"yonler","name":"Yönler"},{"id":"simdiki","name":"Şimdiki"}]
B=[ # dosya, sayfa, x, y, w, h, ad, calisir
('RGiris','revize',0,0,390,844,'Giriş',1),('RLobi','revize',470,0,390,844,'Lobi',1),('RGaraj','revize',940,0,390,844,'Garaj',1),('RParca','revize',1410,0,390,844,'Parça açılışı',1),('RSonuc','revize',1880,0,390,844,'Yarış sonu',1),('RYaris','revize',0,964,844,390,'Canlı yarış',1),('RGarajYatay','revize',924,964,844,390,'Garaj, yatay',1),('RGarajErguvan','revize',2350,0,390,844,'Garaj, Erguvan',1),('RGarajVespera','revize',2820,0,390,844,'Garaj, Vespera',1),('RGarajBuyuk','revize',2820,964,390,844,'Garaj, büyük Selin (öteki seçenek)',1),
('RLobiEski','lobikarsi',0,0,390,844,'Önce',1),('RLobiKitsune','lobikarsi',630,0,390,844,'Sonra: Kitsune',1),('RLobiJaguare','lobikarsi',1100,0,390,844,'Sonra: Jaguaré',1),('RLobiMontclair','lobikarsi',1570,0,390,844,'Sonra: Montclair',1),('RLobiBos','lobikarsi',2040,0,390,844,'Sonra: kendi ligin',1),
('Main','secilen',940,0,390,844,'Garaj',1),('Giris','secilen',0,0,390,844,'Giriş',1),('LobiDikey','secilen',470,0,390,844,'Lobi, dikey',1),('Parca','secilen',1410,0,390,844,'Parça açılışı',1),('Sonuc','secilen',1880,0,390,844,'Yarış sonu',1),
('Lobi','secilen',0,964,844,390,'Lobi, yatay',1),('Yaris','secilen',924,964,844,390,'Canlı yarış',1),('GarajErguvan','secilen',2350,0,390,844,'Garaj, Erguvan',1),('GarajSolaris','secilen',2820,0,390,844,'Garaj, Solaris',1),
('Yon1','yonler',0,0,390,844,'1 Tabela',1),('Yon2','yonler',760,0,390,844,'2 Maket',1),('Yon3','yonler',1520,0,390,844,'3 Gölge',1),
('SimdiGiris','simdiki',0,0,320,694,'Giriş, şimdiki',0),('SimdiGaraj','simdiki',400,0,320,694,'Garaj, şimdiki',0),('SimdiParca','simdiki',800,0,320,694,'İş bitti, şimdiki',0),('SimdiYaris','simdiki',1200,0,700,323,'Canlı yarış, şimdiki',0),('SimdiSonuc','simdiki',1200,403,700,323,'Yarış sonu, şimdiki',0)]
N=json.load(open('notlar.json')) if os.path.exists('notlar.json') else {}
boards={};order=[]
for f,p,x,y,w,h,ad,c in B:
    if not os.path.exists(f'project/{f}.dc.html'): continue
    e=dict(x=x,y=y,w=w,h=h,title=ad,page=p)
    if c: e['is_interactive']=True
    boards[f+'.dc.html']=e; order.append(f+'.dc.html')
json.dump({"v":3,"createdOnFiles":{"v":1,"at":"2026-12-30T13:40:00Z"},"title":"Pit Wall, taze bakış","launch":{"view":"canvas","page":"revize"},"pages":P,"boards":boards,"order":order,"notes":N,"designSystems":[]},open('project/canvas.json','w'),ensure_ascii=False,indent=1)
print(order)
