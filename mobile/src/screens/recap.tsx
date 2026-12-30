/** Back after hours: one page that says what happened, instead of a garage full of badges. */
import { useState } from 'react';
import { Image, View } from 'react-native';
import { lastName, money, teamInfo, trackOf } from '@pitwall/shared';
import { CAR_TOP } from '@/scene/assets';
import { useView } from '@/store/league';
import { C, F, useTheme } from '@/theme';
import { Sheet } from '@/ui/sheet';
import { Btn } from '@/ui/tap';
import { T } from '@/ui/text';
import { span } from '@/ui/time';

const HOUR = 3_600_000;
/** One look per absence: the moment the player was last here. */
const told = new Set<string>();

export function Recap() {
  const v = useView();
  const t = useTheme();
  // What counts is how things stood when the garage door opened, not what the first tap changes.
  const [was] = useState(() => ({ at: v.me.seenAt, now: v.now }));
  const key = `${v.id}:${was.at}`;
  const [open, setOpen] = useState(() => {
    const fresh = was.now - was.at > 6 * HOUR && !told.has(key);
    told.add(key);
    return fresh;
  });
  const raced = v.last && v.rounds.find((r) => r.n === v.last!.round)!.endAt > was.at ? v.last : null;
  const mine = raced?.rows.filter((r) => r.team === v.me.key).sort((a, b) => a.pos - b.pos) ?? [];
  const duel = raced ? v.duelLog.find((d) => d.round === raced.round && (d.a === v.me.key || d.b === v.me.key)) : undefined;
  const parcels = v.me.results.filter((r) => !r.seen).length;
  const deals = v.news.filter((n) => n.at > was.at && (n.kind === 'transfer' || n.kind === 'scrutiny' || n.kind === 'vote')).slice(0, 3);
  const waiting = v.bids.filter((b) => b.to === v.me.key).length + v.duels.filter((d) => d.state === 'asked' && d.b === v.me.key).length;
  const income = raced ? v.me.finance.filter((f) => f.round === raced.round && ['prize', 'sponsor', 'objective', 'duel', 'rule', 'wages'].includes(f.kind)).reduce((s, f) => s + f.amount, 0) : 0;
  if (!raced && !parcels && !deals.length && !waiting) return null;
  const row = (text: string, value?: string, tone?: string) => <View key={text} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 14, paddingVertical: 11, borderTopWidth: 1, borderTopColor: C.line }}><T style={{ flex: 1, fontSize: 16, lineHeight: 22 }}>{text}</T>{value ? <T v="row" c={tone ?? C.ink}>{value}</T> : null}</View>;
  return (
    <Sheet open={open} onClose={() => setOpen(false)} title="Sen yokken" note={`${span(was.now - was.at)} önce buradaydın.`} foot={<Btn label="Garaja gir" onPress={() => setOpen(false)} />}>
      {raced && (
        <View style={{ backgroundColor: t.main, marginHorizontal: -16, paddingHorizontal: 16, paddingVertical: 14, marginBottom: 6 }}>
          <T c={t.on} style={{ fontFamily: F.medium, fontSize: 14 }}>{trackOf(raced.track).name}</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            {mine.map((r) => <View key={r.car}><T c={t.on} style={{ fontFamily: F.wide, fontSize: 44, lineHeight: 50, letterSpacing: -1.6 }}>{r.status === 'finished' ? `${r.pos}.` : r.status === 'mechanical' ? 'arıza' : 'kaza'}</T><T c={t.on} v="small">{lastName(r.driver)}</T></View>)}
            {CAR_TOP[v.me.key] && <Image source={CAR_TOP[v.me.key]} resizeMode="contain" style={{ flex: 1, height: 58 }} />}
          </View>
        </View>
      )}
      {raced ? row(`${raced.rows[0].driver} kazandı`, teamInfo(raced.rows[0].team).short) : null}
      {duel ? row(`Düello, ${teamInfo(duel.a === v.me.key ? duel.b : duel.a).short}`, duel.winner === v.me.key ? 'kazandın' : 'kaybettin', duel.winner === v.me.key ? C.good : C.bad) : null}
      {raced && income ? row('Kasaya giren', money(income), income > 0 ? C.good : C.bad) : null}
      {parcels ? row(parcels > 1 ? `${parcels} iş bitti, paketleri açılmayı bekliyor` : 'Bir iş bitti, paketi açılmayı bekliyor') : null}
      {waiting ? row('Masanda cevap bekleyen teklif var', String(waiting)) : null}
      {deals.map((n) => row(n.title))}
    </Sheet>
  );
}
