/** The end of a season: who won, what it was worth, and whether you stay. */
import { Image, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { BOSSES, futureLevels, num, seasonJeton, teamInfo } from '@pitwall/shared';
import { CAR_TOP } from '@/scene/assets';
import { useLeague, useView } from '@/store/league';
import { C, F, S, ThemeContext, themeOf, useTheme } from '@/theme';
import { Coin, Line, TeamMark } from '@/ui/bits';
import { useColumn } from '@/ui/layout';
import { Band, Empty, Head, Page } from '@/ui/screen';
import { Btn } from '@/ui/tap';
import { T } from '@/ui/text';
import { span, useNow } from '@/ui/time';
import { needLeague } from '@/ui/need';

function Champion({ team, boss, points }: { team: string; boss: string | null; points: number }) {
  const width = useColumn();
  const t = themeOf(team);
  const w = Math.min(300, width * 0.74);
  return (
    <View style={{ alignItems: 'center', paddingTop: 10, paddingBottom: 18, flexGrow: 1, justifyContent: 'center' }}>
      <T c={t.on} style={{ fontFamily: F.medium, fontSize: 16 }}>Şampiyon</T>
      <Animated.View entering={ZoomIn.duration(420)}><T center c={t.on} style={{ fontFamily: F.wide, fontSize: 45.5, lineHeight: 53}}>{teamInfo(team).short}</T></Animated.View>
      {CAR_TOP[team] && <Image source={CAR_TOP[team]} resizeMode="contain" style={{ width: w, height: w * 0.45, marginVertical: 10 }} />}
      <T c={t.on} v="strong">{boss ?? `${BOSSES[team].name}, bot`}, {num(points)} puan</T>
    </View>
  );
}

function Ceremony() {
  const v = useView();
  const t = useTheme();
  const router = useRouter();
  const now = useNow(30_000);
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const s = v.past.at(-1);
  if (!s || v.phase !== 'break') return <Page head={<Head title="Tören" close />}><View style={{ paddingHorizontal: S.edge }}><Empty title="Sezon sürüyor" text="Son bayraktan sonra kupa burada verilir." /></View></Page>;
  const pos = s.constructors.findIndex((x) => x.team === v.me.key) + 1;
  const row = s.constructors[pos - 1];
  const humans = s.constructors.filter((x) => x.userId || x.manager).length;
  const active = v.me.activeRounds / Math.max(1, v.rounds.length - v.me.joinedRound);
  const j = seasonJeton(pos, row.goal, row.expected, humans, active);
  const whole = Math.min(1, ((v.rounds.length - v.me.joinedRound) / v.rounds.length) * 1.25);
  const best = Math.min(99, ...v.me.history.flatMap((h) => h.pos));
  const duels = v.teams.filter((x) => x.key !== v.me.key).reduce((a, x) => { const k = [v.me.key, x.key].sort(); const r = v.h2h[k.join('|')] ?? [0, 0]; const [w, l] = k[0] === v.me.key ? r : [r[1], r[0]]; return [a[0] + w, a[1] + l]; }, [0, 0]);
  const champ = s.constructors[0];
  const c = themeOf(champ.team);
  return (
    <Page share={0.46} cap={c.main} head={
      <ThemeContext.Provider value={c}><View style={{ backgroundColor: c.main, flexGrow: 1 }}>
        <Head title={`${s.season}. sezon bitti`} close small style={{ backgroundColor: c.main, flexGrow: 0, paddingBottom: 0 }} />
        <Champion team={champ.team} boss={champ.manager} points={champ.points} />
      </View></ThemeContext.Provider>
    }>
      <Animated.View entering={FadeInDown.delay(250).duration(300)}>
        <Band title={`Sen ${pos}. bitirdin`} right={pos <= row.goal ? 'Hedef tuttu' : `Hedef ilk ${row.goal} idi`}>
          <Line label="Puan" value={num(row.points)} /><Line label="En iyi yarışın" value={best < 99 ? `${best}.` : '-'} /><Line label="Düellolar" value={`${duels[0]} galibiyet, ${duels[1]} yenilgi`} last />
        </Band>
        <Band tone="sheet" title="Jeton" right={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Coin size={20} /><T v="num">{Math.round(j.total * whole)}</T></View>}>
          <Line label={`${pos}. sıra`} value={`+${j.place}`} note={row.expected >= 7 ? 'Zayıf takımda aynı sıra daha çok eder.' : undefined} />
          <Line label={`Hedef, ilk ${row.goal}`} value={j.goal ? `+${j.goal}` : '0'} tone={j.goal ? 'good' : undefined} />
          {row.expected > pos && <Line label={`Beklentinin üstünde ${row.expected - pos} sıra`} value={`+${j.climb}`} tone="good" last={j.scale === 1 && whole === 1} />}
          {j.scale !== 1 && <Line label={j.scale === 0 ? 'Sezonun yarısından azında vardın' : `Ligde ${humans} kişi vardı`} value={`× ${num(j.scale, 1)}`} tone="bad" last={whole === 1} />}
          {whole < 1 && <Line label="Sezona sonradan katıldın" value={`× ${num(whole, 2)}`} last />}
        </Band>
        <Band title="Puan durumu" flush>
          {s.constructors.map((x, i) => (
            <View key={x.team} style={{ flexDirection: 'row', alignItems: 'center', gap: 11, height: 38, paddingHorizontal: S.edge, backgroundColor: x.team === v.me.key ? t.main : 'transparent' }}>
              <T v="row" c={x.team === v.me.key ? t.on : C.ink} style={{ width: 24, textAlign: 'right' }}>{i + 1}</T><TeamMark team={x.team} size={20} /><T v="row" c={x.team === v.me.key ? t.on : C.ink} style={{ flex: 1 }}>{teamInfo(x.team).short}</T><T v="cell" c={x.team === v.me.key ? t.on : C.ink2}>{x.manager ?? BOSSES[x.team].name}</T><T v="row" c={x.team === v.me.key ? t.on : C.ink} style={{ width: 44, textAlign: 'right' }}>{x.points}</T>
            </View>
          ))}
        </Band>
        <Band tone="asphalt" title="Yeni sezon" right={v.nextSeasonAt ? `${span(v.nextSeasonAt - now)} sonra` : undefined}>
          <T c={C.asphaltInk2} style={{ marginBottom: 14 }}>Bütçeler sıfırlanır, arabalar baştan çizilir. Sürücülerin, tesislerinin çoğu ve düello defterin kalır.{v.me.future ? ` Biriktirdiğin çizimler yeni aracı ${num(futureLevels(v.me.future), 1)} seviye yukarıdan başlatır.` : ''}</T>
          <Btn label={v.me.stay ? 'Yerin ayrıldı' : 'Kalıyorum'} kind="light" disabled={busy || v.me.stay} onPress={() => void act({ do: 'stay', stay: true })} />
          <Btn label="Sezonun hikâyesi" kind="line" style={{ marginTop: 10, borderWidth: 2, borderColor: '#FFFFFF' }} onPress={() => router.replace('/bulten')} />
        </Band>
      </Animated.View>
    </Page>
  );
}
export default needLeague(Ceremony);
