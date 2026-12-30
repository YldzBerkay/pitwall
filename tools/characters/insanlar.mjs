// Who is who. One line per person: id, sex, age, looks, clothes, pose. Names live in shared/src/people.ts; only the looks are decided here.
// body: erkek | kiz · skin 01 (light) .. 10 (deep) · eye: kahve ela yesil mavi gri · hair: kivircik topuz dalgali kakullu_topuz kut yan_ayrik sifir (shaved) · colours: web/boya.js DYES
// face: taban genc kalp oval yuvarlak keskin kare genis uzun yumusak olgun · beard: golge kirli kisa cember biyik · figure: atletik zayif iri ince dolgun
// wear: tulum ceket varsity sunucu · acc: sapka kulaklik kare_gozluk yuvarlak_gozluk gunes_gozlugu · pose: pozlar.mjs · angle: where we stand (degrees, + is the person's left), turn: how far the head is turned to us (0..1.2)
const rows = `
d01 m 27 | 04 kahve kivircik koyu_kahve olgun kirli atletik | tulum | kavus 14 .9 | smile .045
d02 f 23 | 03 ela kut koyu_kahve olgun - ince | tulum | dur -16 1.0 | smile .05
d03 m 29 | 02 mavi yan_ayrik koyu_sari kare golge atletik | tulum | dik 20 .8 | smile .02
d04 m 31 | 02 gri dalgali kestane uzun kisa zayif | tulum | bel -12 1.1 | smile .035
d05 f 26 | 02 mavi topuz sari keskin - ince | tulum | ikibel 12 .8 | smile .03 brow -.01
d06 m 25 | 03 kahve yan_ayrik siyah oval - zayif | tulum | dur 22 .9 | smile .02
d07 m 28 | 05 kahve dalgali siyah genis kisa atletik | tulum | kavus -10 1.0 | smile .06
d08 f 24 | 09 kahve kakullu_topuz siyah kalp - ince | tulum | bel 18 1.0 | smile .065
d09 m 33 | 02 mavi sifir acik_kahve kare kirli iri | tulum | ikibel 4 .6 | smile -.01 brow -.015
d10 m 22 | 04 ela kut koyu_kahve taban - zayif | tulum | dik -20 1.0 | smile .055
d11 f 28 | 02 yesil yan_ayrik kestane uzun - ince | tulum | dik 14 1.0 | smile .035
d12 m 24 | 01 yesil kivircik kizil uzun golge zayif | tulum | bel 16 .8 | smile .06
d13 f 21 | 01 gri kut platin kalp - ince | tulum | dur 10 .7 | smile .03
d14 m 30 | 07 kahve kivircik siyah olgun cember atletik | tulum | kavus 18 1.0 | smile .055
d15 m 26 | 03 mavi dalgali koyu_sari genis golge atletik | tulum sapka | dur -14 1.0 | smile .06
d16 f 22 | 02 kahve kut siyah oval - ince | tulum | ikibel -14 1.0 | smile .05
d17 m 37 | 02 gri yan_ayrik kir olgun kirli atletik | tulum | kavus -16 .9 | smile .01 brow -.01
d18 m 25 | 06 kahve kivircik siyah keskin kirli zayif | tulum | dik 12 .9 | smile .03
d19 f 30 | 01 mavi kakullu_topuz koyu_sari olgun - ince | tulum | bel -18 1.0 | smile .035
d20 m 23 | 03 yesil dalgali kumral oval - zayif | tulum | yaka 14 1.0 | smile .05
d21 f 24 | 07 kahve topuz siyah oval - ince | tulum | dik -12 1.1 | smile .055
d22 m 29 | 06 kahve yan_ayrik siyah genis biyik atletik | tulum | ikibel 10 .9 | smile .05
d23 m 27 | 04 ela dalgali siyah kare kisa atletik | tulum | dik 24 .9 | smile .03
d24 f 20 | 01 yesil topuz kizil uzun - ince | tulum | dur 20 1.0 | smile .065
d25 m 32 | 02 mavi sifir koyu_sari uzun kisa atletik | tulum | bel 12 1.1 | smile .02
d26 m 28 | 09 kahve sifir siyah kare golge iri | tulum | dur -18 1.0 | smile .06
d27 f 25 | 04 kahve dalgali siyah keskin - ince | tulum | bel 8 .9 | smile .03
d28 m 21 | 01 mavi yan_ayrik sari taban - zayif | tulum | dur 16 .8 | smile .045
d29 f 27 | 03 gri kut kumral uzun - ince | tulum | ikibel 16 1.0 | smile .025
d30 m 19 | 04 yesil kivircik kumral genc - zayif | tulum | bel -14 1.0 | smile .07
d31 m 34 | 04 mavi kut koyu_sari olgun kisa atletik | tulum | ikibel -8 1.0 | smile .045
d32 f 23 | 02 ela yan_ayrik acik_kahve yumusak - ince | tulum | dur -10 .8 | smile .05
d33 m 24 | 02 kahve dalgali siyah yumusak - zayif | tulum | dik -16 1.0 | smile .025
d34 f 29 | 04 yesil kakullu_topuz koyu_kahve keskin - ince | tulum | dik 18 .9 | smile .03
d35 m 20 | 02 yesil kivircik sari yuvarlak - zayif | tulum sapka | dur 14 1.0 | smile .06
d36 f 19 | 06 ela kivircik koyu_kahve yuvarlak - ince | tulum | bel 14 1.1 | smile .075
d37 m 22 | 02 gri yan_ayrik acik_kahve keskin - zayif | tulum kare_gozluk | dur 10 1.0 | smile .015
d38 f 26 | 03 kahve topuz koyu_kahve olgun - ince | tulum | ikibel -18 1.0 | smile .045
d39 m 31 | 03 kahve kut siyah kare kirli iri | tulum | dik 8 .8 | smile .0 brow -.012
d40 f 21 | 10 kahve kivircik siyah kalp - ince | tulum | dur 18 1.0 | smile .06
d41 m 20 | 05 kahve dalgali koyu_kahve taban - zayif | tulum | yaka -12 1.0 | smile .055
d42 f 24 | 01 mavi dalgali sari genis - ince | tulum | dik 22 .9 | smile .045
d43 m 18 | 08 kahve kivircik siyah genc - zayif | tulum | dur -14 1.1 | smile .07
d44 m 40 | 03 kahve yan_ayrik kir olgun cember atletik | tulum | kavus 8 .8 | smile .02
d45 m 18 | 03 kahve kut koyu_kahve genc - zayif | tulum | dur 14 1.0 | smile .06
d46 f 17 | 04 ela dalgali koyu_kahve yumusak - ince | tulum | bel -14 1.0 | smile .065
d47 m 18 | 01 mavi dalgali kizil genc - zayif | tulum | dik -12 1.0 | smile .06
d48 f 18 | 10 kahve topuz siyah yuvarlak - ince | tulum | ikibel 12 1.0 | smile .06
d49 m 17 | 03 yesil yan_ayrik koyu_kahve genc - zayif | tulum | bel 14 1.0 | smile .055
d50 f 19 | 03 kahve yan_ayrik siyah yuvarlak - ince | tulum | dur -16 1.0 | smile .05
d51 m 19 | 06 ela kut siyah taban - zayif | tulum | yaka 14 1.0 | smile .06
d52 f 18 | 01 mavi topuz platin yumusak - ince | tulum | dik 16 1.0 | smile .04
d53 m 18 | 07 kahve yan_ayrik siyah oval - zayif | tulum | dur -16 1.0 | smile .055
d54 f 17 | 01 ela kivircik kizil kalp - ince | tulum | dur 16 1.0 | smile .07
d55 m 18 | 10 kahve sifir siyah genc - zayif | tulum | bel -14 1.0 | smile .06
d56 f 18 | 02 ela dalgali kestane kalp - ince | tulum | dik -16 1.0 | smile .055
d57 m 17 | 01 gri kut sari yuvarlak - zayif | tulum | dur 18 1.0 | smile .05
d58 f 19 | 09 kahve dalgali siyah keskin - ince | tulum | bel 16 1.0 | smile .05
d59 m 18 | 02 kahve kut siyah yumusak - zayif | tulum | dik 14 1.0 | smile .035
d60 f 18 | 05 kahve kakullu_topuz koyu_kahve yuvarlak - ince | tulum | ikibel -14 1.0 | smile .06
s01 f 41 | 02 mavi kut koyu_sari olgun - atletik | ceket kare_gozluk | bel 14 1.0 | smile .04
s02 m 38 | 05 kahve sifir siyah genis kisa iri | varsity | dik -10 1.0 | smile .05
s03 f 35 | 01 gri topuz platin uzun - ince | ceket kulaklik | dur 18 .9 | smile .03
s04 m 47 | 04 kahve yan_ayrik gri olgun biyik dolgun | ceket yuvarlak_gozluk | dik -14 1.0 | smile .05
s05 f 33 | 09 kahve kakullu_topuz siyah keskin - ince | varsity | dur -16 1.0 | smile .055
s06 m 36 | 10 kahve sifir siyah genis cember iri | ceket sapka | dur 14 1.0 | smile .065
s07 m 44 | 02 mavi dalgali kir kare kisa atletik | varsity sapka | dur 20 .9 | smile .03
s08 f 31 | 04 kahve kut siyah kalp - ince | ceket kulaklik | tablet -14 1.0 | smile .05
s09 m 50 | 02 gri yan_ayrik gri uzun cember zayif | ceket kare_gozluk | dik 12 1.0 | smile .02
s10 f 39 | 05 kahve topuz koyu_kahve genis - dolgun | varsity | dur 14 1.0 | smile .065
s11 m 42 | 03 kahve yan_ayrik siyah yuvarlak golge atletik | ceket kulaklik kare_gozluk | dur -16 1.0 | smile .025
s12 f 46 | 01 yesil yan_ayrik gri olgun - atletik | ceket | bel 10 1.0 | smile .045
s13 m 34 | 03 ela kivircik koyu_kahve kare kirli atletik | varsity sapka | dik 16 .9 | smile .04
s14 f 29 | 06 kahve dalgali siyah oval - ince | ceket yuvarlak_gozluk | tablet 16 1.0 | smile .055
s15 m 37 | 06 kahve yan_ayrik siyah olgun kisa atletik | ceket kulaklik | bel -12 1.0 | smile .035
s16 f 40 | 02 mavi yan_ayrik koyu_sari kare - atletik | varsity sapka | dur -18 1.0 | smile .05
s17 m 32 | 07 kahve dalgali siyah yumusak kirli zayif | ceket kare_gozluk | tablet 12 1.0 | smile .05
s18 f 45 | 02 gri kut kir uzun - atletik | ceket kulaklik kare_gozluk | dik 14 1.0 | smile .025
s19 m 30 | 04 yesil kut koyu_kahve keskin golge zayif | varsity | dur 12 .9 | smile .045
s20 f 28 | 03 ela kakullu_topuz kumral yuvarlak - ince | varsity | dik -14 1.0 | smile .065
p1 f 34 | 03 ela kut koyu_kahve olgun - ince | sunucu | dur 16 1.0 | smile .06 | #7A2740 #1C1C22
p2 m 41 | 04 kahve yan_ayrik kir olgun kirli atletik | sunucu | dik -14 1.0 | smile .05 | #26324F #EDE8DD
e1 f 32 | 03 ela topuz kumral olgun - ince | ceket kulaklik | tablet 14 1.0 | smile .07 brow .02
m1 m 35 | 04 kahve kivircik koyu_kahve olgun kirli atletik | ceket | bel 14 1.0 | smile .05
m2 f 37 | 03 kahve yan_ayrik siyah keskin - ince | ceket kare_gozluk | dur -14 1.0 | smile .04
m3 m 40 | 09 kahve sifir siyah olgun kisa iri | ceket | dik 14 1.0 | smile .055
m4 f 30 | 01 yesil kut kizil kalp - ince | ceket | bel -12 1.0 | smile .06
m5 m 52 | 02 mavi yan_ayrik gri kare cember dolgun | ceket yuvarlak_gozluk | dur 16 1.0 | smile .04`;
const ROLE = { d: 'driver', s: 'staff', p: 'presenter', e: 'engineer', m: 'manager' };
export const PEOPLE = rows.trim().split('\n').map((l) => {
  const [who, looks, wear, how, mood, colours] = l.split('|').map((x) => x.trim()); const [id, sex, age] = who.split(' '); const [skin, eye, hair, hairColor, face, beard, figure] = looks.split(' '); const [outfit, ...accessories] = wear.split(' '); const [pose, angle, turn] = how.split(' '); const m = mood.split(' '); const feel = {}; for (let i = 0; i < m.length; i += 2) feel[m[i]] = +m[i + 1]; const [primary, secondary] = (colours || '').split(' ');
  return { id, role: ROLE[id[0]], sex, age: +age, look: { body: sex === 'f' ? 'kiz' : 'erkek', skin: `skin_${skin}`, eye, hair, hairColor, face, ...(beard === '-' ? {} : { beard }), figure, outfit, variant: 'takim', accessories }, pose, angle: +angle, turn: +turn, feel, ...(primary ? { wear: { primary, secondary } } : {}) };
});
