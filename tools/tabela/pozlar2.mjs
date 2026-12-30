import { P, st, up, down, hip } from './poz.mjs'; const R='/Users/berkay/Documents/My-Projects/pit-wall/tools/characters/'; const { POSES } = await import(R+'pozlar.mjs');
const two=(x,y,z=.10,s=1)=>({tracks:{...st(s),bend:-4,shrug:.010,side:2.5*s},hands:{left:[up(1,x,y,z)],right:[up(-1,x,y,z)]},fingers:{left:[[0,'fist']],right:[[0,'fist']]}});
export const POZ={ levha:two(.075,.40,.13,1), levha2:two(.075,.40,.13,-1), sira:two(.06,.385,.13,1), sira2:two(.06,.385,.13,-1), sevinc:two(.20,.36,.08,1), sevinc2:two(.20,.36,.08,-1), cep:()=>POSES.cepler(), kavus:()=>POSES.kavus(), anlat:()=>POSES.anlat(),
 cok:{tracks:{...st(-1),bend:14,shrug:-.02,'head.out':.02},hands:{right:[{t:0,at:'eyes',o:[-.03,.03,.085],tip:[.75,.6,-.05],palm:[.05,0,-1],el:[-.4,-.3,.2]}],left:[down(1)]},fingers:{right:[[0,'open']]}},
 bagir:{tracks:{...st(1),bend:9,'head.out':.02},hands:{right:[{t:0,at:'chin',o:[-.095,.015,.10],tip:[.05,.85,.5],palm:[.95,.05,.1],el:[-.6,-.1,.2]}],left:[down(1)]},fingers:{right:[[0,'flat']]}},
 tut:P.a.m,
 tablet:()=>POSES.tablet(), rahat:()=>POSES.cepler(), selam:()=>POSES.selam(), kolbag:()=>POSES.kolbag(), bel:()=>POSES.bel(), tekcep:()=>POSES.tekcep(), kemer:()=>POSES.kemer(), dik:()=>POSES.dik(), arkada:()=>POSES.arkada(), yaka:()=>POSES.yaka(),
 // avuclar acik, one egilmis: rica eder
 rica:{tracks:{...st(1),bend:7,shrug:.016,'head.out':.02},hands:{left:[{t:0,at:'chest',o:[.150,-.120,.255],tip:[.25,.30,.92],palm:[-.15,.95,-.25],el:[.6,-.6,-.2]}],right:[{t:0,at:'chest',o:[-.150,-.130,.250],tip:[-.25,.30,.92],palm:[.15,.95,-.25],el:[-.6,-.6,-.2]}]},fingers:{left:[[0,'open']],right:[[0,'open']]}},
 // gel isareti: bir kol acik, garaji gosterir
 buyur:{tracks:{...st(-1),bend:2,twist:8,side:-3},hands:{left:[{t:0,at:'shoulderL',o:[.330,-.200,.150],tip:[.88,.10,.45],palm:[.10,.90,.40],el:[.4,-.8,-.2]}],right:[hip(-1)]},fingers:{left:[[0,'open']],right:[[0,[.3,.55,.6,.65,.7,0]]]}} };
export const YUZ={sakin:{smile:.036,brow:.004},sevinc:{smile:.054,brow:.008,mouthw:.02},uzgun:{smile:-.034,brow:.010,browtilt:-9,mouthw:-.05},ciddi:{smile:.012,brow:.002}};
