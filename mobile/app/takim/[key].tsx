/** Another garage: what can be seen from outside, and somebody who could look inside. */
import { Image, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { AXES, AXIS_LABEL, BOT_LABEL, SPY_CHANCE, SPY_COST, SPY_HOURS, difficulty, money, overall, teamInfo } from '@pitwall/shared';
import { CAR_STILL } from '@/scene/assets';
import { Face } from '@/scene/portrait';
import { useLeague, useView } from '@/store/league';
import { C, ThemeContext, themeOf } from '@/theme';
import { Bar } from '@/ui/bits';
import { JobLine } from '@/ui/job';
import { Slot } from '@/ui/marks';
import { usePage } from '@/ui/layout';
import { Head, Page, Part } from '@/ui/screen';
import { Btn } from '@/ui/tap';
import { T } from '@/ui/text';
import { say } from '@/ui/toast';
import { needLeague } from '@/ui/need';

function TeamPage() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const v = useView();
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const page = usePage(false, 0.42);
  const x = v.teams.find((q) => q.key === key);
  if (!x) return null;
  const info = teamInfo(x.key);
  const t = themeOf(x.key);
  const me = v.teams.find((q) => q.key === v.me.key)!;
  const place = v.table.indexOf(x.key) + 1;
  const spy = v.me.jobs.find((j) => j.kind === 'spy');
  const isMe = x.key === v.me.key;
  return (
    <ThemeContext.Provider value={t}>
      <View style={{ flex: 1 }}>
        <Page pad share={0.42} head={<Head title={info.name} note={`${info.city}. ${x.manager ? `${x.manager} yönetiyor` : `Bot yönetiyor: ${BOT_LABEL[x.bot].toLocaleLowerCase('tr')}`}.`}>
          {CAR_STILL[x.key] && <Image source={CAR_STILL[x.key]} resizeMode="contain" accessibilityLabel={`${info.name} aracı`} style={{ width: page.head - 10, height: Math.min(200, page.head * 0.46), marginLeft: -15, marginBottom: page.wide ? 0 : -24, marginTop: page.wide ? 'auto' : 0 }} />}
        </Head>}>
          {!page.wide && <View style={{ height: 14 }} />}
          <View style={{ flexDirection: 'row', gap: 18 }}>
            <View style={{ flex: 1 }}><T v="small" c={C.ink2}>Sıra</T><T v="num">{place}</T></View>
            <View style={{ flex: 1 }}><T v="small" c={C.ink2}>Puan</T><T v="num">{x.points}</T></View>
            <View style={{ flex: 1 }}><T v="small" c={C.ink2}>Beklenen</T><T v="num">{x.expected}</T></View>
            <View style={{ flex: 1 }}><T v="small" c={C.ink2}>Zorluk</T><T v="h3" style={{ marginTop: 3 }}>{difficulty(x.expected)}</T></View>
          </View>
          <Part title="Sürücüler">
            <View style={{ gap: 12 }}>
              {x.seats.map((d) => (
                <View key={d.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
                  <Face id={d.face} team={x.key} size={58} />
                  <View style={{ flex: 1 }}><T v="h3" numberOfLines={1}>{d.name}</T><T v="small" c={C.ink2}>{d.age} yaş, {d.stats.points} puan{d.injured ? ', sakat' : ''}</T></View>
                  <T v="num" c={t.ink}>{overall(d)}</T>
                </View>
              ))}
            </View>
          </Part>
          <Part title="Araba" right={isMe ? undefined : 'Siyah çizgi: senin araban'}>
            <View style={{ gap: 12 }}>
              {AXES.map((a) => (
                <View key={a} style={{ gap: 5 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="strong">{AXIS_LABEL[a]}</T><T v="row">{Math.round(x.axes[a])}</T></View><Bar value={x.axes[a]} best={isMe ? undefined : me.axes[a]} height={9} color={t.ink} /></View>
              ))}
            </View>
          </Part>
          {!isMe && v.phase === 'racing' && (
            <Part title="İçeriye bir göz">
              {spy ? <Slot on><JobLine job={spy} note="" /></Slot> : (
                <View style={{ gap: 12 }}>
                  <T c={C.ink2}>Adamın {SPY_HOURS} saatte döner. %{Math.round(SPY_CHANCE * 100)} ihtimalle yarış planlarını görür ve bir parçanın çizimini getirir. Yakalanırsa bültene düşersin.</T>
                  <Btn label="Casus gönder" note={money(SPY_COST)} kind="quiet" disabled={busy || v.me.money < SPY_COST} onPress={() => void act({ do: 'spy', target: x.key }).then((ok) => ok && say('Yola çıktı. Akşama haber gelir.', 'good'))} />
                </View>
              )}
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
      </View>
    </ThemeContext.Provider>
  );
}

export default needLeague(TeamPage);
