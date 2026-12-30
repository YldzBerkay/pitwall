/** Another garage: what everybody can see, and what only somebody who has been inside knows. */
import { useState } from 'react';
import { Image, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { BOSSES,
  AXES, AXIS_LABEL, BOT_LABEL, INTEL_RACES, LOOK_WORD, PARTS, PART_LABEL, PHASES, PROTEST_COST, SIDE_LABEL, SPY_CHANCE, SPY_COST, SPY_HOURS, VEIL_COST, axesOf, difficulty, h2hOf, money, overall, teamInfo,
} from '@pitwall/shared';
import type { Driver, PartKey } from '@pitwall/shared';
import { CAR_STILL } from '@/scene/assets';
import { Face } from '@/scene/portrait';
import { OfferSheet, SaySheet } from '@/screens/paddock';
import { useLeague, useView } from '@/store/league';
import { C, F, ThemeContext, themeOf } from '@/theme';
import { Bar } from '@/ui/bits';
import { JobLine } from '@/ui/job';
import { usePage } from '@/ui/layout';
import { Slot } from '@/ui/marks';
import { Head, Page, Part } from '@/ui/screen';
import { Sheet } from '@/ui/sheet';
import { Btn, Go, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { say } from '@/ui/toast';
import { needLeague } from '@/ui/need';

function TeamPage() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const v = useView();
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const page = usePage(false, 0.42);
  const [want, setWant] = useState<Driver | null>(null);
  const [talk, setTalk] = useState(false);
  const [doubt, setDoubt] = useState(false);
  const x = v.teams.find((q) => q.key === key);
  if (!x) return null;
  const info = teamInfo(x.key);
  const t = themeOf(x.key);
  const place = v.table.indexOf(x.key) + 1;
  const spy = v.me.jobs.find((j) => j.kind === 'spy');
  const isMe = x.key === v.me.key;
  const mine = axesOf(v.me.car);
  const { known } = x;
  const racing = v.phase === 'racing';
  const [won, lost] = h2hOf(v, v.me.key, x.key);
  const duel = v.duels.some((d) => d.state === 'on' && [d.a, d.b].includes(v.me.key));
  const asked = v.duels.some((d) => d.state === 'asked' && d.a === v.me.key);
  const protested = v.me.protests.some((p) => p.round === v.round || (p.target === x.key && v.round - p.round < 3));
  const whisper = v.news.find((n) => n.kind === 'scrutiny' && n.round === v.round && n.data)?.data?.find((w) => w.team === x.key);
  const small = (label: string, value: string) => <View style={{ flex: 1 }}><T v="small" c={C.ink2}>{label}</T><T v="num" numberOfLines={1} adjustsFontSizeToFit>{value}</T></View>;
  return (
    <ThemeContext.Provider value={t}>
      <View style={{ flex: 1 }}>
        <Page pad share={0.42} head={<Head title={info.name} note={x.manager ? `${x.manager}, takım patronu` : undefined}>
          {!x.manager && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 }}>
              <Face id={BOSSES[x.key].face} team={x.key} size={58} />
              <View style={{ flex: 1 }}><T c={t.on} numberOfLines={1} style={{ fontFamily: F.say, fontSize: 21, lineHeight: 25 }}>{BOSSES[x.key].name}</T><T c={t.on} style={{ fontFamily: F.lean, fontSize: 17, lineHeight: 21 }}>takım patronu, bot. {BOT_LABEL[x.bot]}</T></View>
            </View>
          )}
          {CAR_STILL[x.key] && <Image source={CAR_STILL[x.key]} resizeMode="contain" accessibilityLabel={`${info.name} aracı`} style={{ width: page.head - 10, height: Math.min(200, page.head * 0.46), marginLeft: -15, marginBottom: page.wide ? 0 : -24, marginTop: page.wide ? 'auto' : 0 }} />}
        </Head>}>
          {!page.wide && <View style={{ height: 14 }} />}
          <View style={{ flexDirection: 'row', gap: 14 }}>{small('Sıra', String(place))}{small('Puan', String(x.points))}{small('Beklenen', String(x.expected))}{isMe ? small('Zorluk', difficulty(x.expected)) : small('Aranızda', `${won}-${lost}`)}</View>
          {!isMe && racing && (
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
              <Btn label={duel ? 'Düellon var' : asked ? 'Cevap bekliyorsun' : 'Meydan oku'} size="s" wide={false} style={{ flex: 1.3 }} disabled={busy || duel || asked || v.step !== 0} onPress={() => void act({ do: 'duel', target: x.key }).then((ok) => ok && say(`${info.short} haberi aldı.`, 'good'))} />
              <Btn label="Telsiz" kind="quiet" size="s" wide={false} style={{ flex: 1 }} onPress={() => setTalk(true)} />
            </View>
          )}
          <Part title="Sürücüler" right={!isMe && racing ? 'Dokun, teklif ver' : undefined}>
            <View>
              {x.seats.map((d, i) => (
                <Tap key={d.id} disabled={isMe || !racing} accessibilityLabel={`${d.name}, ${overall(d)}${isMe ? '' : '. Teklif ver'}`} onPress={() => setWant(d)} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 72, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                  <Face id={d.face} team={x.key} size={56} />
                  <View style={{ flex: 1 }}><T v="h3" numberOfLines={1}>{d.name}</T><T v="small" c={C.ink2}>{d.age} yaş, {d.stats.points} puan{d.injured ? ', sakat' : d.last ? ', son sezonu' : d.rookie === v.season ? ', çaylak' : ''}</T></View>
                  <T v="num" c={t.ink}>{overall(d)}</T>{!isMe && racing && <Go color={C.ink2} size={18} />}
                </Tap>
              ))}
            </View>
          </Part>
          <Part title="Araba" right={isMe ? undefined : known ? `Kesin bilgi, ${known.until}. yarışa kadar` : 'Uzaktan bakınca'}>
            <View style={{ gap: 12 }}>
              {AXES.map((a) => known ? (
                <View key={a} style={{ gap: 5 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="strong">{AXIS_LABEL[a]}</T><T v="row">{Math.round(known.axes[a])}</T></View><Bar value={known.axes[a]} best={isMe ? undefined : mine[a]} height={9} color={t.ink} /></View>
              ) : (
                <View key={a} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }} accessible accessibilityLabel={`${AXIS_LABEL[a]}: ${LOOK_WORD[x.look[a]]}`}>
                  <T v="strong" style={{ width: 104 }}>{AXIS_LABEL[a]}</T>
                  <View style={{ flex: 1, flexDirection: 'row', gap: 4 }}>{[0, 1, 2, 3, 4].map((n) => <View key={n} style={{ flex: 1, height: 10, backgroundColor: n <= x.look[a] ? t.ink : '#DEDED8' }} />)}</View>
                  <T v="cell" style={{ width: 54, textAlign: 'right' }}>{LOOK_WORD[x.look[a]]}</T>
                </View>
              ))}
              {known && !isMe && <T v="small" c={C.ink2}>Siyah çizgi senin araban.</T>}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 16, columnGap: 14 }}>
              {PARTS.map((p) => {
                const k = known?.parts[p];
                const sus = whisper?.part === p;
                return (
                  <View key={p} style={{ width: '46%', flexGrow: 1, minHeight: 48, justifyContent: 'center', borderTopWidth: 1, borderTopColor: C.line }}>
                    <T style={{ fontFamily: F.medium, fontSize: 14, lineHeight: 18 }}>{PART_LABEL[p]}{sus ? <T c={C.bad} style={{ fontFamily: F.bold, fontSize: 14 }}> ?</T> : null}</T>
                    <T v="cell" c={C.ink2} numberOfLines={1}>{k ? `${k.level}. seviye${Math.abs(k.lean) > 0.2 ? `, ${SIDE_LABEL[p][k.lean > 0 ? 1 : 0].toLocaleLowerCase('tr')}` : ''}` : PHASES[x.phases[p] - 1]}</T>
                  </View>
                );
              })}
            </View>
            {known && !isMe && <T c={C.ink2} style={{ marginTop: 12 }}>Motorları %{known.engines.map((e) => Math.round(e)).join(' ve %')}. {known.jobs.length ? `Tezgâhta ${known.jobs.map((j) => PART_LABEL[j.part!].toLocaleLowerCase('tr')).join(', ')}.` : 'Tezgâhları boş.'}</T>}
          </Part>
          {!isMe && racing && (
            <Part title="İçeriye bir göz">
              {spy ? <Slot on><JobLine job={spy} note="" /></Slot> : (
                <View style={{ gap: 12 }}>
                  <T c={C.ink2}>Adamın {SPY_HOURS} saatte döner. %{Math.round(SPY_CHANCE * 100)} ihtimalle bütün sayılarını {INTEL_RACES} yarışlığına açar ve bir çizim getirir. Yakalanırsa bültene düşersin.</T>
                  <Btn label="Casus gönder" note={money(SPY_COST)} kind="quiet" disabled={busy || v.me.money < SPY_COST} onPress={() => void act({ do: 'spy', target: x.key }).then((ok) => ok && say('Yola çıktı. Akşama haber gelir.', 'good'))} />
                </View>
              )}
              <View style={{ gap: 12, marginTop: 18 }}>
                {whisper && <T v="strong" c={C.bad}>Padok bu takımın {PART_LABEL[whisper.part].toLocaleLowerCase('tr')} parçasını konuşuyor.</T>}
                <T c={C.ink2}>Bir parçasının kural dışı olduğundan eminsen denetçileri çağır. Tutarsa paran döner, parça sökülür, sen 25 kariyer puanı alırsın.</T>
                <Btn label={protested ? 'Bu hafta itiraz hakkın yok' : 'İtiraz et'} note={protested ? ' ' : money(PROTEST_COST)} kind="quiet" disabled={busy || protested || v.step !== 0 || v.me.money < PROTEST_COST} onPress={() => setDoubt(true)} />
              </View>
            </Part>
          )}
          {isMe && racing && (
            <Part title="Garajın kapısı">
              <T c={C.ink2} style={{ marginBottom: 12 }}>{v.me.veil >= v.round ? 'Perde çekili: bu yarışa kadar casusların şansı üçte bire indi.' : 'Perde çekersen bu yarışa kadar casusların şansı üçte bire iner ve kimin geldiğini öğrenirsin.'}</T>
              <Btn label={v.me.veil >= v.round ? 'Perde çekili' : 'Perdeyi çek'} note={v.me.veil >= v.round ? ' ' : money(VEIL_COST)} kind="quiet" disabled={busy || v.me.veil >= v.round || v.me.money < VEIL_COST} onPress={() => void act({ do: 'veil' }).then((ok) => ok && say('Garaj karardı.', 'good'))} />
            </Part>
          )}
          {x.history.length > 0 && (
            <Part title="Yarışlar">
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {x.history.map((h) => <View key={h.round} style={{ minWidth: 44, paddingVertical: 6, alignItems: 'center', backgroundColor: Math.min(...h.pos) <= 3 ? t.tint : '#E7E7E2' }}><T v="tiny" c={C.ink2}>{h.round}</T><T v="row">{Math.min(...h.pos)}</T></View>)}
              </View>
              <T v="small" c={C.ink2} style={{ marginTop: 8 }}>Her yarışta iyi olan aracın sırası.</T>
            </Part>
          )}
        </Page>
        <OfferSheet key={want?.id} team={x.key} driver={want} onClose={() => setWant(null)} />
        <SaySheet open={talk} onClose={() => setTalk(false)} to={x.key} />
        <Sheet open={doubt} onClose={() => setDoubt(false)} title="Hangi parça?" note={`${info.short}. Tutmazsa ${money(PROTEST_COST)} yanar.`}>
          <View style={{ marginBottom: 8 }}>
            {PARTS.map((p: PartKey) => <Tap key={p} feel="light" accessibilityLabel={PART_LABEL[p]} onPress={() => { setDoubt(false); void act({ do: 'protest', target: x.key, part: p }).then((ok) => { if (!ok) return; const hit = useLeague.getState().view!.news[0]; say(hit.title, hit.title.startsWith('Kural') ? 'good' : 'bad'); }); }} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: C.line }}><T v="h3">{PART_LABEL[p]}</T><T v="cell" c={whisper?.part === p ? C.bad : C.ink2}>{whisper?.part === p ? 'padok bunu konuşuyor' : PHASES[x.phases[p] - 1]}</T></Tap>)}
          </View>
        </Sheet>
      </View>
    </ThemeContext.Provider>
  );
}


export default needLeague(TeamPage);
