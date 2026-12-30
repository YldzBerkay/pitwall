/** Back after hours: one page that says what happened, instead of a garage full of badges. */
import { useState } from 'react';
import { Image, View } from 'react-native';
import { PART_LABEL, lastName, money, teamInfo, trackOf } from '@pitwall/shared';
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
  const parcels = v.me.results.filter((r) => !r.seen).length;
  const deals = v.news.filter((n) => n.at > was.at && (n.kind === 'transfer' || n.kind === 'scrutiny' || n.kind === 'vote')).slice(0, 3);
  const waiting = v.bids.filter((b) => b.to === v.me.key).length;
  const income = raced ? v.me.finance.filter((f) => f.round === raced.round && ['prize', 'sponsor', 'objective', 'rule', 'wages'].includes(f.kind)).reduce((s, f) => s + f.amount, 0) : 0;
  // Jobs the idle mechanics gave themselves: the player must see where the money went.
  const own = [...v.me.jobs.filter((j) => j.own && j.startedAt > was.at).map((j) => ({ part: j.part!, cost: j.cost })), ...v.me.results.filter((r) => r.own && r.at > was.at).map((r) => ({ part: r.part!, cost: r.own! }))];
  if (!raced && !parcels && !deals.length && !waiting && !own.length) return null;
  const row = (text: string, value?: string, tone?: string) => <View key={text} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 14, paddingVertical: 11, borderTopWidth: 1, borderTopColor: C.line }}><T style={{ flex: 1, fontSize: 16, lineHeight: 22 }}>{text}</T>{value ? <T v="row" c={tone ?? C.ink}>{value}</T> : null}</View>;
  return (
    <Sheet open={open} onClose={() => setOpen(false)} title="Sen yokken" note={`${span(was.now - was.at)} önce buradaydın.`} foot={<Btn label="Garaja gir" onPress={() => setOpen(false)} />}>
      {raced && (
        <View style={{ backgroundColor: t.main, marginHorizontal: -16, paddingHorizontal: 16, paddingVertical: 14, marginBottom: 6 }}>
          <T c={t.on} style={{ fontFamily: F.medium, fontSize: 14 }}>{trackOf(raced.track).name}</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            {mine.map((r) => <View key={r.car}><T c={t.on} style={{ fontFamily: F.wide, fontSize: 50, lineHeight: 58}}>{r.status === 'finished' ? `${r.pos}.` : r.status === 'mechanical' ? 'arıza' : 'kaza'}</T><T c={t.on} v="small">{lastName(r.driver)}</T></View>)}
            {CAR_TOP[v.me.key] && <Image source={CAR_TOP[v.me.key]} resizeMode="contain" style={{ flex: 1, height: 58 }} />}
          </View>
        </View>
      )}
      {raced ? row(`${raced.rows[0].driver} kazandı`, teamInfo(raced.rows[0].team).short) : null}
      {raced && income ? row('Kazanç', money(income), income > 0 ? C.good : C.bad) : null}
      {parcels ? row(parcels > 1 ? `${parcels} iş bitti` : 'Bir iş bitti') : null}
      {own.length ? row(`Mekanikler boş kaldı, kendileri iş seçti: ${[...new Set(own.map((o) => PART_LABEL[o.part].toLocaleLowerCase('tr')))].join(', ')}`, money(-own.reduce((s, o) => s + o.cost, 0)), C.bad) : null}
      {waiting ? row('Cevap bekleyen teklif', String(waiting)) : null}
      {deals.map((n) => row(n.title))}
    </Sheet>
  );
}
