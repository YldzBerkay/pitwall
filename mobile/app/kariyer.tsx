/** The part of a manager that no season can take away. */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Settings } from 'lucide-react-native';
import { RANKS, num, rankOf, teamInfo } from '@pitwall/shared';
import { get } from '@/api/client';
import type { CareerBody } from '@/api/types';
import { Me } from '@/scene/me';
import { useSession } from '@/store/session';
import { C, S, useTheme } from '@/theme';
import { Coin, TeamMark } from '@/ui/bits';
import { Kerb } from '@/ui/marks';
import { Body, Head, Part } from '@/ui/screen';
import { Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { needHome } from '@/ui/need';

function Career() {
  const t = useTheme();
  const router = useRouter();
  const { home } = useSession();
  const [data, setData] = useState<CareerBody | null>(null);
  useEffect(() => { void get<CareerBody>('/career').then((r) => r.ok && setData(r.data)); }, []);
  if (!home) return null;
  const { rank, next, share, index } = rankOf(home.profile.xp);
  const c = data?.career;
  const stat = (label: string, n: number | undefined, wide?: boolean) => <View style={{ width: wide ? '100%' : '30%', flexGrow: 1 }}><T v="num">{num(n ?? 0)}</T><T v="small" c={C.ink2}>{label}</T></View>;
  return (
    <View style={{ flex: 1 }}>
      <Head title={home.profile.nicknameBase} right={<Tap accessibilityLabel="Ayarlar" onPress={() => router.push('/ayarlar')} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Settings size={24} color={t.on} /></Tap>} style={{ paddingBottom: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 14 }}>
          <View style={{ marginLeft: -S.edge }}><Me width={158} onPress={() => router.push('/avatar')} /></View>
          <View style={{ flex: 1, paddingBottom: 22 }}>
            <T v="h1" c={t.on}>{rank.name}</T>
            <T c={t.onSoft}>{index + 1}. basamak, {num(home.profile.xp)} puan</T>
            <Kerb value={share} wall style={{ marginTop: 11 }} />
            <T v="small" c={t.onSoft} style={{ marginTop: 6 }}>{next ? `${next.name} için ${num(next.from - home.profile.xp)} puan` : 'Daha yukarısı yok'}</T>
          </View>
        </View>
      </Head>
      <Body>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 16, columnGap: 14 }}>
          {stat('Şampiyonluk', c?.titles)}{stat('Galibiyet', c?.wins)}{stat('Podyum', c?.podiums)}{stat('İlk cep', c?.poles)}{stat('Yarış', c?.races)}{stat('Tutan hedef', c?.targets)}
        </View>
        <Part title="Günlük seri" right={`En uzunu ${c?.best_streak ?? 0} gün`}>
          <View style={{ flexDirection: 'row', gap: 6 }}>{Array.from({ length: 7 }, (_, i) => { const on = i < ((c?.streak ?? 0) % 7 || ((c?.streak ?? 0) > 0 ? 7 : 0)); return <View key={i} style={{ flex: 1, height: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.ink : '#E1E1DB' }}>{i === 6 ? <Coin size={20} /> : <T v="row" c={on ? '#FFFFFF' : C.ink2}>{i + 1}</T>}</View>; })}</View>
          <T v="small" c={C.ink2} style={{ marginTop: 8 }}>Günün listesini yedi gün üst üste bitir, 30 jeton al.</T>
        </Part>
        <Part title="Kupa dolabı">
          {c?.cabinet.length ? c.cabinet.map((x, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 66, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              <TeamMark team={x.team} size={34} />
              <View style={{ flex: 1 }}><T v="h3">{x.pos === 1 ? 'Şampiyon' : `${x.pos}. sıra`}, {teamInfo(x.team).short}</T><T v="small" c={C.ink2} numberOfLines={1}>{x.league}, {x.season}. sezon. {x.pos <= x.goal ? 'Hedefi tuttu' : `Hedef ${x.goal}. idi`}</T></View>
              <View style={{ flexDirection: 'row', gap: 5, alignItems: 'center' }}><Coin size={16} /><T v="row">{x.jeton}</T></View>
            </View>
          )) : <T c={C.ink2}>Bitirdiğin her sezon burada durur. İlki için sezon sonunu bekle.</T>}
        </Part>
        <Part title="Menajerler" right={data ? `Sıran ${num(data.place)}` : undefined}>
          {(data?.top ?? []).map((x, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 42, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              <T v="row" style={{ width: 26 }}>{i + 1}</T><T v="row" numberOfLines={1} style={{ flex: 1 }}>{x.name}</T><T v="small" c={C.ink2}>{rankOf(x.xp).rank.name}</T><T v="row" style={{ width: 62, textAlign: 'right' }}>{num(x.xp)}</T>
            </View>
          ))}
        </Part>
        <Part title="Basamaklar">
          {RANKS.map((r, i) => <View key={r.key} style={{ flexDirection: 'row', justifyContent: 'space-between', minHeight: 36, alignItems: 'center', opacity: i > index ? 0.55 : 1 }}><T v={i === index ? 'strong' : 'body'} c={i === index ? t.ink : C.ink}>{r.name}</T><T v="cell">{num(r.from)}</T></View>)}
        </Part>
      </Body>
    </View>
  );
}

export default needHome(Career);
