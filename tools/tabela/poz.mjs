// Kisi pozlari: tabela tutan (kol yukarida), lolipop tutan kol
export const st=(s=1)=>({'hips.x':-0.022*s,'hips.roll':-4*s,'hips.y':-0.006,'hips.yaw':-4*s,twist:4*s,side:2.5*s,bend:0,knees:-0.02});
export const up=(k,x=.2,y=.30,z=.10)=>({t:0,at:k>0?'shoulderL':'shoulderR',o:[k*x,y,z],tip:[k*.05,1,.05],palm:[-k*.5,.05,.85],el:[k*.5,0,0]});
export const hip=(k)=>({t:0,at:k>0?'hipL':'hipR',o:[k*.03,.075,.035],tip:[-k*.55,-.45,.70],palm:[-k*.80,.10,-.55],el:[k*1.4,.4,-.4]});
export const down=(k)=>({t:0,at:k>0?'hipL':'hipR',o:[k*.075,-.03,.05],tip:[0,-1,.18],palm:[-k*1,0,.1],el:[k*.6,0,-.6]});
const loose=[.35,.35,.42,.48,.52,0];
export const P={
 a:{m:{tracks:{...st(1),bend:-3,side:4,twist:-6},hands:{left:[up(1,.115,.36,.12)],right:[down(-1)]},fingers:{left:[[0,'fist']],right:[[0,loose]]}},face:{smile:.16,brow:.10,mouthw:.16}},
 b:{m:{tracks:{...st(1),bend:-3,side:6,twist:-8},hands:{left:[up(1,.13,.37,.12)],right:[hip(-1)]},fingers:{left:[[0,'fist']],right:[[0,[.3,.55,.6,.65,.7,0]]]}},face:{smile:.30,brow:.14,mouthw:.22,open:.2}},
 c:{m:{tracks:{...st(1),bend:-2,side:3,twist:-4},hands:{left:[up(1,.10,.38,.13)],right:[down(-1)]},fingers:{left:[[0,'fist']],right:[[0,loose]]}},face:{smile:.40,brow:.18,mouthw:.30,jaw:.3}},
};
