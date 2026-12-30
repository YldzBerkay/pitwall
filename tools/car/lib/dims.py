"""Butun parcalarin ortak olculeri (metre). 2026 kurallarina gore gercek oranlar.

Govde x = +-1.575'te aksli bir taslakta cizilir; Blender'a yazilirken x ekseni XS ile uzatilir ve
dingil 3360 mm olur. Tekerlekler taslak yaricapta (0,3855) kurulup RS ile gercek capa (725 mm) iner.
"""
XF, XR = 1.575, -1.575
XS = 1.0667                     # taslak -> gercek dingil mesafesi
HALF_W = 0.95
R0 = 0.3855                     # taslak lastik yaricapi
R = 0.3625                      # gercek lastik yaricapi
RS = R / R0
WF, WR = 0.285, 0.380           # lastik genislikleri
YF, YR = HALF_W - WF / 2, HALF_W - WR / 2
RIM = 0.252                     # taslak jant yaricapi
RIDE = 0.035
DZ = R - 0.385                  # gobek yuksekligi farki (suspansiyon uclari)
