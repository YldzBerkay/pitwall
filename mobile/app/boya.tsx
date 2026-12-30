/** The paint shop: three colours and a pattern, tried on the real car. The whole garage follows it. */
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import { PAINTS, PATTERNS, lookOf, ownLook } from '@pitwall/shared';
import type { Look } from '@pitwall/shared';
import { CarStage } from '@/scene/car-stage';
import type { CarStageHandle } from '@/scene/car-stage';
import { TryOn } from '@/screens/try-on';
import { useLeague, useView } from '@/store/league';
import { useTops } from '@/store/tops';
import { C, F, S, ThemeContext, themeOf, useTheme } from '@/theme';
import { contrast } from '@/theme/color';
import { Seg } from '@/ui/bits';
import { JobLine } from '@/ui/job';
import { useColumn } from '@/ui/layout';
import { needLeague } from '@/ui/need';
import { Btn, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { say } from '@/ui/toast';

type Pot = 'primary' | 'secondary' | 'accent';
const POTS: { key: Pot | 'pattern'; label: string }[] = [{ key: 'primary', label: 'Gövde' }, { key: 'secondary', label: 'İkinci' }, { key: 'accent', label: 'Çizgi' }, { key: 'pattern', label: 'Desen' }];
const same = (a: Look, b: Look) => a.primary === b.primary && a.secondary === b.secondary && a.accent === b.accent && a.pattern === b.pattern;
/** What each pattern does to a flank, small. */
const CUT: Record<string, string> = {
  sweep: 'M0 44C30 40 44 20 60 0V44Z', split: 'M34 0H60V44H22Z', stripe: 'M0 16H60V28H0Z', block: 'M0 0H22V44H0Z', chevron: 'M0 44L30 14L60 44V26L30 0L0 26Z', wave: 'M0 30C12 16 20 16 30 28S50 40 60 24V44H0Z', dazzle: 'M0 0L20 12L8 24L30 20L22 44H0ZM60 8L42 20L54 34L38 44H60Z', fade: '',
};

function Pattern({ name, look, on, w, onPress }: { name: keyof typeof PATTERNS; look: Look; on: boolean; w: number; onPress: () => void }) {
  return (
    <Tap accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={PATTERNS[name]} onPress={onPress} style={{ width: w, gap: 3 }}>
      <View style={{ padding: 3, borderRadius: 9, borderWidth: 2.5, borderColor: on ? C.ink : 'transparent' }}>
        <Svg width="100%" height={(w - 11) * 0.62} viewBox="0 0 60 44" preserveAspectRatio="none">
          <Defs><ClipPath id="kutu"><Rect width={60} height={44} rx={5} /></ClipPath></Defs>
          <G clipPath="url(#kutu)">
            <Rect width={60} height={44} fill={look.primary} />
            {name === 'fade' ? [0, 1, 2, 3, 4, 5].flatMap((x) => [0, 1, 2, 3].map((y) => <Circle key={`${x}${y}`} cx={8 + x * 10 + (y % 2) * 5} cy={6 + y * 11} r={0.8 + x * 0.95} fill={look.secondary} />)) : <Path d={CUT[name]} fill={look.secondary} stroke={look.accent} strokeWidth={2.4} />}
          </G>
        </Svg>
      </View>
      <T center style={{ fontFamily: on ? F.big : F.lean, fontSize: 16, lineHeight: 19 }}>{PATTERNS[name]}</T>
    </Tap>
  );
}

function Choose({ draft, set }: { draft: Look; set: (l: Look) => void }) {
  const [pot, setPot] = useState<Pot | 'pattern'>('primary');
  const width = useColumn() - S.edge * 2;
  const cell = Math.floor(width / 7);
  const pick = (c: string) => {
    if (pot === 'pattern') return;
    // The body's two colours never match: the one that is taken moves over to the other pot.
    const next = { ...draft, [pot]: c };
    if (next.primary === next.secondary) next[pot === 'primary' ? 'secondary' : 'primary'] = pot === 'primary' ? draft.primary : draft.secondary;
    set(next);
  };
  return (
    <View style={{ paddingHorizontal: S.edge, gap: 14 }}>
      <Seg items={POTS} value={pot} onChange={setPot} />
      {pot === 'pattern' ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 }}>{(Object.keys(PATTERNS) as (keyof typeof PATTERNS)[]).map((p) => <Pattern key={p} name={p} look={draft} on={draft.pattern === p} w={Math.floor(width / 4)} onPress={() => set({ ...draft, pattern: p })} />)}</View>
      ) : (
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {PAINTS.map((c) => {
            const on = draft[pot] === c;
            return (
              <Tap key={c} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`Renk ${PAINTS.indexOf(c) + 1}`} onPress={() => pick(c)} style={{ width: cell, height: cell, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: cell - 7, height: cell - 7, borderRadius: 9, backgroundColor: c, borderWidth: contrast(c, C.sheet) < 1.4 ? 1.5 : 0, borderColor: C.line, alignItems: 'center', justifyContent: 'center' }}>
                  {on && <Svg width={24} height={24} viewBox="0 0 24 24"><Path d="M4 12.5l5.2 5.2L20 6.5" fill="none" stroke={contrast(c, '#FFFFFF') > 2.4 ? '#FFFFFF' : C.ink} strokeWidth={3.6} /></Svg>}
                </View>
              </Tap>
            );
          })}
        </View>
      )}
    </View>
  );
}

function Shop() {
  const v = useView();
  const router = useRouter();
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const car = useRef<CarStageHandle>(null);
  const job = v.me.jobs.find((j) => j.kind === 'paint');
  const now = lookOf(v.me.key, v.me.look);
  const own = ownLook(v.me.key);
  const [draft, setDraft] = useState<Look>(job ? lookOf(v.me.key, job.look) : now);
  const paint = async () => {
    const look = same(draft, own) ? null : draft;
    const top = look && (await car.current?.top());
    if (!(await act({ do: 'paint', look }))) return;
    if (look && top) useTops.getState().keep(v.me.key, look, top);
    say('Araban boyahanede, 30 dakika sonra hazır.', 'good');
    if (router.canGoBack()) router.back();
    else router.replace('/garaj');
  };
  return (
    <ThemeContext.Provider value={themeOf(v.me.key, same(draft, own) ? null : draft)}>
      <TryOn
        title="Boya" car={(insets) => <CarStage ref={car} look={draft} insets={insets} style={{ flex: 1 }} />}
        foot={job ? <JobLine job={job} note="Kuruyunca garajında görünür" /> : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {!same(draft, own) && <Tap accessibilityLabel="Takımın kendi boyası" onPress={() => setDraft(own)} style={{ height: 56, paddingHorizontal: 16, borderRadius: 6, borderWidth: 2, borderColor: C.ink, justifyContent: 'center' }}><T style={{ fontFamily: F.big, fontSize: 18, lineHeight: 22 }}>İlk hâli</T></Tap>}
            <View style={{ flex: 1 }}><PaintButton off={busy || same(draft, now)} onPress={() => void paint()} /></View>
          </View>
        )}
      >
        <Choose draft={draft} set={setDraft} />
      </TryOn>
    </ThemeContext.Provider>
  );
}
function PaintButton({ off, onPress }: { off: boolean; onPress: () => void }) {
  useTheme();
  return <Btn label="Boyat" note={off ? ' ' : '30 dk'} disabled={off} onPress={onPress} />;
}

export default needLeague(Shop);
