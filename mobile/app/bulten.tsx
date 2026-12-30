/** The bulletin: the last story in full, told by the presenter, and the rest of the paddock below. */
import { useEffect, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import * as Speech from 'expo-speech';
import { Volume2, VolumeX } from 'lucide-react-native';
import { PRESENTERS } from '@pitwall/shared';
import type { News } from '@pitwall/shared';
import { Desk } from '@/scene/desk';
import { useLeague, useView } from '@/store/league';
import { serverNow } from '@/store/session';
import { C, S, useTheme } from '@/theme';
import { TeamMark } from '@/ui/bits';
import { Head, Part, TopCap } from '@/ui/screen';
import { Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { span } from '@/ui/time';
import { needLeague } from '@/ui/need';

const ago = (at: number): string => {
  const m = serverNow() - at;
  return m < 60_000 ? 'az önce' : `${span(m)} önce`;
};
const MAIN: News['kind'][] = ['report', 'preview', 'quali', 'season', 'leader'];

function Bulletin() {
  const v = useView();
  const t = useTheme();
  const { width } = useWindowDimensions();
  const [id, setId] = useState<string | null>(null);
  const [talking, setTalking] = useState(false);
  const stories = v.news.filter((n) => MAIN.includes(n.kind));
  const main = stories.find((n) => n.id === id) ?? stories[0];
  const rest = v.news.filter((n) => !MAIN.includes(n.kind)).slice(0, 14);
  useEffect(() => { void useLeague.getState().act({ do: 'read' }); }, []);
  useEffect(() => () => void Speech.stop(), []);
  const talk = () => {
    if (talking) {
      void Speech.stop();
      return setTalking(false);
    }
    setTalking(true);
    Speech.speak(`${main.title}. ${main.body.join(' ')}`, { language: 'tr-TR', rate: 1.02, pitch: main.by === 'p1' ? 1.1 : 0.9, onDone: () => setTalking(false), onStopped: () => setTalking(false), onError: () => setTalking(false) });
  };
  if (!main) return null;
  const by = main.by === 'desk' ? null : PRESENTERS[main.by];
  return (
    <View style={{ flex: 1, backgroundColor: C.sheet }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 48 }}>
        <Head title="Bülten" style={{ paddingBottom: 0 }} right={<Tap accessibilityLabel={talking ? 'Sesi kapat' : 'Sesli dinle'} onPress={talk} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>{talking ? <VolumeX size={24} color={t.on} /> : <Volume2 size={24} color={t.on} />}</Tap>}>
          <Desk mood={main.kind === 'report' || main.kind === 'season' ? 'excited' : main.kind === 'quali' ? 'neutral' : 'serious'} width={Math.min(width, 560)} />
        </Head>
        <View style={{ paddingHorizontal: S.edge, paddingTop: 20 }}>
          <T v="hero" accessibilityRole="header">{main.title}</T>
          <T v="small" c={C.ink2} style={{ marginTop: 6 }}>{by ? `${by.name}, ` : ''}{ago(main.at)}</T>
          <View style={{ gap: 12, marginTop: 14 }}>{main.body.map((p, i) => <T key={i} style={{ fontSize: i === 0 ? 17.5 : 16, lineHeight: i === 0 ? 25.5 : 23.5 }}>{p}</T>)}</View>
          {stories.length > 1 && (
            <Part title="Öteki haberler">
              {stories.filter((n) => n.id !== main.id).slice(0, 6).map((n, i) => (
                <Tap key={n.id} accessibilityLabel={n.title} onPress={() => { void Speech.stop(); setTalking(false); setId(n.id); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                  {n.teams[0] ? <TeamMark team={n.teams[0]} size={30} /> : null}
                  <View style={{ flex: 1 }}><T v="h3" numberOfLines={1}>{n.title}</T><T v="small" c={C.ink2} numberOfLines={1}>{n.round}. yarış, {ago(n.at)}</T></View>
                </Tap>
              ))}
            </Part>
          )}
          {rest.length > 0 && (
            <Part title="Padoktan">
              {rest.map((n, i) => (
                <View key={n.id} style={{ flexDirection: 'row', gap: 12, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                  {n.teams[0] ? <TeamMark team={n.teams[0]} size={26} /> : null}
                  <View style={{ flex: 1, gap: 2 }}><T v="strong">{n.title}</T><T v="small" c={C.ink2}>{n.body.join(' ')}</T></View>
                  <T v="tiny" c={C.ink3}>{ago(n.at)}</T>
                </View>
              ))}
            </Part>
          )}
        </View>
      </ScrollView>
      <TopCap />
    </View>
  );
}

export default needLeague(Bulletin);
