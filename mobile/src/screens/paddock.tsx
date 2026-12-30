/** What happens between the teams: the question of the day, duels, offers, the ballot and the wire. */
import { useState } from 'react';
import { Image, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Check } from 'lucide-react-native';
import { BOSSES, BID_HOURS, DUEL_ASKED, DUEL_PRIZE, LINES, RULE_TEXT, SAY_PER_ROUND, WHO, answerText, askerOf, signsOf, driverValue, h2hOf, lineText, money, overall, questionOf, ruleSpan, teamInfo } from '@pitwall/shared';
import type { Bid, Driver, DuelResult, LineGroup, Wire } from '@pitwall/shared';
import { CAR_TOP } from '@/scene/assets';
import { Bust, Face } from '@/scene/portrait';
import { useLeague, useView } from '@/store/league';
import { serverNow } from '@/store/session';
import { C, F, S, themeOf, useTheme } from '@/theme';
import { contrast } from '@/theme/color';
import { Seg, TeamMark } from '@/ui/bits';
import { useBleed, useColumn } from '@/ui/layout';
import { Paint } from '@/ui/marks';
import { Band } from '@/ui/screen';
import { Sheet } from '@/ui/sheet';
import { Btn, Tap } from '@/ui/tap';
import { EVEN, T } from '@/ui/text';
import { span } from '@/ui/time';
import { say } from '@/ui/toast';

const short = (key: string) => teamInfo(key).short;

// ── The question of the day ────────────────────────────────────────────────

export function ChoiceCard() {
  const v = useView();
  const t = useTheme();
  const width = useColumn();
  const edges = useBleed(S.edge);
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const c = v.me.choice;
  const q = c && questionOf(c.key);
  if (!c || !q || v.phase !== 'racing' || c.round !== v.round) return null;
  const name = v.me.drivers.find((x) => x.id === c.driverId)?.name.split(' ')[0] ?? 'Sürücün';
  const fill = (x: string) => x.replaceAll('{d}', name);
  const by = askerOf(v.me);
  const done = c.pick !== null;
  const narrow = width < 330;
  // White answers need a ground they can be seen on; some teams' second colour is white itself.
  const pale = contrast(t.second, C.card) < 1.5;
  const [ground, ink] = pale ? [t.nav, '#FFFFFF'] : [t.second, t.onSecond];
  return (
    <View style={{ backgroundColor: ground, paddingTop: 14, paddingBottom: 18, ...edges, overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Bust alive id={by.face} team={by.role === WHO.p1 ? null : v.me.key} width={104} height={108} style={{ marginLeft: -8, marginBottom: -2 }} />
        <View style={{ flex: 1, paddingBottom: 12 }}>
          <T c={ink} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ fontFamily: F.lean, fontSize: 17, lineHeight: 21 }}><T c={ink} style={{ fontFamily: F.big, fontSize: 17 }}>{by.name}</T>, {by.role}</T>
          <T c={ink} accessibilityRole="header" {...EVEN} style={{ fontFamily: F.say, fontSize: 24, lineHeight: 27, paddingTop: 2 }}>{done ? answerText(c, name) : fill(q.title)}</T>
          {!done && <T c={ink} style={{ fontFamily: F.lean, fontSize: 17, lineHeight: 20.5, paddingTop: 3 }}>{fill(q.text)}</T>}
        </View>
      </View>
      {!done && (
        <View style={{ flexDirection: narrow ? 'column' : 'row', gap: 10 }}>
          {q.answers.map((a, i) => (
            <View key={i} style={{ flex: narrow ? undefined : 1 }}>
              <Tap feel="light" disabled={busy} accessibilityLabel={`${a.label}: ${a.hint}`} onPress={() => void act({ do: 'choose', pick: i as 0 | 1 })} style={{ minHeight: 84, paddingHorizontal: 13, paddingVertical: 10, borderRadius: S.r, backgroundColor: C.card }}>
                <T numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.say, fontSize: 21, lineHeight: 25 }}>{a.label}</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10 }}>{signsOf(a).map((x) => <T key={x.text} c={x.good ? C.good : C.bad} style={{ fontFamily: F.big, fontSize: 17, lineHeight: 21 }}>{x.text}</T>)}</View>
              </Tap>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

// ── Duels ──────────────────────────────────────────────────────────────────

/** Two cars nose to nose, the score between them. */
function Versus({ a, b, note }: { a: string; b: string; note: string }) {
  const v = useView();
  const width = useColumn();
  const w = Math.min(130, (width - 110) / 2);
  const [x, y] = h2hOf(v, a, b);
  const one = (k: string, flip: boolean) => (
    <View style={{ flex: 1, alignItems: flip ? 'flex-end' : 'flex-start' }}>
      {CAR_TOP[k] && <Image source={CAR_TOP[k]} resizeMode="contain" style={{ width: w, height: w * 0.44, transform: [{ scaleX: flip ? -1 : 1 }] }} />}
      <T c="#FFFFFF" numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 15, lineHeight: 20, marginTop: 4 }}>{short(k)}</T>
      <T c={C.asphaltInk2} numberOfLines={1} style={{ fontFamily: F.tight, fontSize: 14.5, lineHeight: 17 }}>{v.teams.find((q) => q.key === k)?.manager ?? BOSSES[k].name}</T>
    </View>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }} accessible accessibilityLabel={`${short(a)} ile ${short(b)}, aralarında ${x} - ${y}. ${note}`}>
      {one(a, false)}
      <View style={{ alignItems: 'center', width: 74 }}><T c="#FFFFFF" style={{ fontFamily: F.wide, fontSize: 27.5, lineHeight: 32}}>{x}-{y}</T><T c={C.asphaltInk2} center style={{ fontFamily: F.tight, fontSize: 14.5, lineHeight: 17 }}>{note}</T></View>
      {one(b, true)}
    </View>
  );
}

export function DuelCard({ quiet }: { /** only when there is something to answer or to see */ quiet?: boolean }) {
  const v = useView();
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const [pick, setPick] = useState(false);
  if (v.phase !== 'racing') return null;
  const me = v.me.key;
  const on = v.duels.find((d) => d.state === 'on' && (d.a === me || d.b === me));
  const asked = v.duels.filter((d) => d.state === 'asked' && d.b === me);
  const mine = v.duels.find((d) => d.state === 'asked' && d.a === me);
  const last = v.duelLog.find((d) => d.a === me || d.b === me);
  if (quiet && !on && !asked.length) return null;
  const place = v.table.indexOf(me);
  // People first, then whoever stands near in the table.
  const near = v.table.filter((k) => k !== me).sort((a, b) => Number(v.teams.find((t) => t.key === b)!.human) - Number(v.teams.find((t) => t.key === a)!.human) || Math.abs(v.table.indexOf(a) - place) - Math.abs(v.table.indexOf(b) - place)).slice(0, 6);
  const taken = (k: string) => v.duels.some((d) => d.state === 'on' && (d.a === k || d.b === k));
  return (
    <Band tone="asphalt" title="Düello" right={on ? `Kazanana ${money(on.by ? DUEL_ASKED : DUEL_PRIZE)}` : undefined}>
      {on ? <Versus a={me} b={on.a === me ? on.b : on.a} note={v.step === 2 ? 'yarışta' : 'bu yarışta'} />
        : asked.length ? (
          <View style={{ gap: 14 }}>
            {asked.map((d) => (
              <View key={d.a} style={{ gap: 12 }}>
                <Versus a={me} b={d.a} note="meydan okuyor" />
                <View style={{ flexDirection: 'row', gap: 10 }}><Btn label="Kabul" kind="light" size="s" wide={false} style={{ flex: 1 }} disabled={busy} onPress={() => void act({ do: 'duelAnswer', from: d.a, yes: true }).then((ok) => ok && say('Anlaştık. Pistte görüşürüz.', 'good'))} /><Tap accessibilityLabel="Bugün olmaz" disabled={busy} onPress={() => void act({ do: 'duelAnswer', from: d.a, yes: false })} style={{ minHeight: 44, paddingHorizontal: 16, justifyContent: 'center' }}><T v="strong" c="#FFFFFF">Bugün olmaz</T></Tap></View>
              </View>
            ))}
          </View>
        ) : (
          <>
            <T c={C.asphaltInk2}>{mine ? `${short(mine.b)} takımına sordun, cevap bekleniyor.` : 'İyi aracı önde bitiren ödülü alır. Kaybeden ödemez.'}</T>
            {!mine && v.step === 0 && <Btn label="Meydan oku" kind="light" style={{ marginTop: 14 }} onPress={() => setPick(true)} />}
          </>
        )}
      {last && !quiet && <Last d={last} me={me} />}
      <Sheet open={pick} onClose={() => setPick(false)} title="Kime?" note={`Kabul ederse kazanana ${money(DUEL_ASKED)}.`}>
        <View style={{ marginHorizontal: -S.edge }}>
          {near.map((k) => {
            const x = v.teams.find((t) => t.key === k)!;
            const [a, b] = h2hOf(v, me, k);
            return (
              <Tap key={k} disabled={busy || taken(k)} accessibilityLabel={`${teamInfo(k).name}${x.manager ? `, ${x.manager}` : ''}`} onPress={() => { setPick(false); void act({ do: 'duel', target: k }).then((ok) => ok && say(`${short(k)} haberi aldı.`, 'good')); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62, paddingHorizontal: S.edge, borderTopWidth: 1, borderTopColor: C.line, opacity: taken(k) ? 0.45 : 1 }}>
                {CAR_TOP[k] && <Image source={CAR_TOP[k]} resizeMode="contain" style={{ width: 84, height: 37 }} />}
                <View style={{ flex: 1 }}><T v="h3">{short(k)}</T><T v="small" c={C.ink2}>{x.manager ?? BOSSES[k].name}, {v.table.indexOf(k) + 1}. sırada{taken(k) ? ', sözü var' : ''}</T></View>
                {a + b > 0 && <T v="row">{a}-{b}</T>}
              </Tap>
            );
          })}
        </View>
      </Sheet>
    </Band>
  );
}
function Last({ d, me }: { d: DuelResult; me: string }) {
  const won = d.winner === me;
  const other = d.a === me ? d.b : d.a;
  const [mine, theirs] = d.a === me ? d.pos : [d.pos[1], d.pos[0]];
  return <T v="small" c={C.asphaltInk2} style={{ marginTop: 14, fontSize: 14 }}>Geçen yarış: {short(other)} karşısında {mine}. ve {theirs}. bitirdiniz, <T v="strong" c={won ? C.up : C.down} style={{ fontSize: 14 }}>{won ? 'kazandın' : 'kaybettin'}</T>.</T>;
}

// ── Offers ─────────────────────────────────────────────────────────────────

const driverIn = (v: ReturnType<typeof useView>, team: string, id: string): Driver | undefined => (team === v.me.key ? v.me.drivers : v.teams.find((x) => x.key === team)?.seats ?? []).find((d) => d.id === id);

export function Offers({ first }: { first?: boolean }) {
  const v = useView();
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  if (!v.bids.length) return null;
  const row = (b: Bid) => {
    const mine = b.from === v.me.key;
    const d = driverIn(v, b.to, b.person);
    const g = b.give ? driverIn(v, b.from, b.give) : undefined;
    const worth = d ? driverValue(d) : 0;
    const all = b.price + (g ? driverValue(g) : 0);
    return (
      <View key={b.id} style={{ paddingVertical: 14, borderTopWidth: 1, borderTopColor: C.line, gap: 11 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {d && <Face id={d.face} team={b.to} size={54} />}
          <View style={{ flex: 1 }}>
            <T v="h3" numberOfLines={1}>{d ? `${d.name}, ${overall(d)}` : 'Sürücü'}</T>
            <T c={C.ink2}>{mine ? `${short(b.to)} takımına önerdin` : `${short(b.from)}${v.teams.find((x) => x.key === b.from)?.manager ? ` (${v.teams.find((x) => x.key === b.from)!.manager})` : ''} istiyor`}: {[b.price > 0 ? money(b.price) : '', g ? `${g.name} (${overall(g)})` : b.give ? 'bir sürücü' : ''].filter(Boolean).join(' ve ')}</T>
            {!mine && worth > 0 && (g || !b.give) && <T v="small" c={all >= worth ? C.good : C.bad} style={{ fontSize: 14 }}>Değeri {money(worth)}, teklif toplamı {money(all)}</T>}
          </View>
        </View>
        {mine ? <Btn label="Geri çek" note={`${span(b.until - serverNow())} kaldı`} kind="quiet" size="s" disabled={busy} onPress={() => void act({ do: 'bidDrop', id: b.id })} />
          : <View style={{ flexDirection: 'row', gap: 10 }}><Btn label="Kabul et" size="s" wide={false} style={{ flex: 1 }} disabled={busy} onPress={() => void act({ do: 'bidAnswer', id: b.id, yes: true }).then((ok) => ok && say('El sıkıştınız.', 'good'))} /><Btn label="Hayır" kind="quiet" size="s" wide={false} style={{ flex: 1 }} disabled={busy} onPress={() => void act({ do: 'bidAnswer', id: b.id, yes: false })} /></View>}
      </View>
    );
  };
  return <Band first={first} title="Teklifler" right={`${BID_HOURS} saat geçerli`} style={{ paddingBottom: 8 }}>{v.bids.map(row)}</Band>;
}

/** Makes an offer for somebody else's driver: money, or one of one's own and the difference. */
export function OfferSheet({ team, driver, onClose }: { team: string; driver: Driver | null; onClose: () => void }) {
  const v = useView();
  const t = useTheme();
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const [give, setGive] = useState<string | null>(null);
  const [ratio, setRatio] = useState(1.05);
  if (!driver) return null;
  const x = v.teams.find((q) => q.key === team)!;
  const worth = driverValue(driver);
  const g = v.me.drivers.find((d) => d.id === give);
  const price = Math.max(0, Math.round((worth * ratio - (g ? driverValue(g) : 0)) * 100) / 100);
  const steps = x.human ? [0.92, 1, 1.05, 1.1, 1.15] : [0.95, 1.05, 1.15, 1.3, 1.45];
  const send = async () => {
    if (await act({ do: 'bid', team, person: driver.id, price, ...(give ? { give } : {}) })) {
      say(`Teklif ${short(team)} masasında.`, 'good');
      onClose();
    }
  };
  return (
    <Sheet open onClose={onClose} title={driver.name} note={`${short(team)}, ${driver.age} yaş${driver.last ? ', son sezonu' : ''}, gücü ${overall(driver)}, değeri ${money(worth)}`} foot={<><Btn label="Teklifi gönder" note={[price ? money(price) : '', g ? g.name.split(' ')[0] : ''].filter(Boolean).join(' + ') || '0 M'} disabled={busy || v.me.money < price || v.step !== 0} onPress={() => void send()} />{v.me.money < price ? <T v="small" c={C.bad}>Bütçen {money(price - v.me.money)} eksik.</T> : null}</>}>
      <View style={{ gap: 18 }}>
        <View style={{ gap: 9 }}>
          <T v="h3">Karşılığında sürücü de ver</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {[null, ...v.me.drivers].map((d) => {
              const on = (d?.id ?? null) === give;
              return (
                <Tap key={d?.id ?? 'yok'} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={d ? `${d.name}, ${overall(d)}` : 'Yalnız para'} onPress={() => setGive(d?.id ?? null)} style={{ width: 74, height: 92, alignItems: 'center', justifyContent: 'flex-end', backgroundColor: on ? t.tint : C.card }}>
                  <Paint color={on ? t.ink : C.paint} full={on} />
                  {d ? <Bust id={d.face} team={v.me.key} width={66} height={58} /> : <View style={{ height: 58, justifyContent: 'center' }}><T v="strong">Para</T></View>}
                  <T style={{ fontFamily: F.tightBold, fontSize: 14.5, lineHeight: 24 }}>{d ? `${overall(d)}, ${money(driverValue(d))}` : 'yalnız'}</T>
                </Tap>
              );
            })}
          </View>
          {!g && v.me.drivers.length >= 4 && <T v="small" c={C.bad}>Kadron dolu: ancak takasla alabilirsin.</T>}
        </View>
        <View style={{ gap: 9 }}>
          <T v="h3">Ne kadar cömertsin?</T>
          <Seg items={steps.map((r) => ({ key: String(r), label: `%${Math.round(r * 100)}` }))} value={String(steps.includes(ratio) ? ratio : steps[2])} onChange={(k) => setRatio(Number(k))} />
          <T c={C.ink2}>{x.human ? `${x.manager}, ${short(x.key)} patronu. ${BID_HOURS} saat içinde cevaplar. Aranızda sezonda tek alışveriş.` : 'Bot takım. Takas işini kolaylaştırır.'}</T>
        </View>
      </View>
    </Sheet>
  );
}

// ── The ballot ─────────────────────────────────────────────────────────────

export function Ballot() {
  const v = useView();
  const t = useTheme();
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  if (v.phase !== 'racing') return null;
  if (!v.vote) {
    return v.rule ? <Band tone="sheet" title={RULE_TEXT[v.rule.key].label} right={`${v.rule.until}. yarışa kadar`}><T c={C.ink2}>{RULE_TEXT[v.rule.key].text} Takımlar böyle oyladı.</T></Band> : null;
  }
  const { options, mine, voted, closesAt } = v.vote;
  return (
    <Band title="Kural oylaması" right={`${span(closesAt - v.now)} kaldı`}>
      <T c={C.ink2} style={{ marginBottom: 12 }}>Kazanan kural {ruleSpan(v.rounds.length)} yarış sürer. {voted.length} takım oy verdi.</T>
      <View style={{ gap: 10 }}>
        {options.map((k) => {
          const on = mine === k;
          return (
            <Tap key={k} feel="light" disabled={busy} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${RULE_TEXT[k].label}. ${RULE_TEXT[k].text}`} onPress={() => void act({ do: 'vote', rule: k }).then((ok) => ok && say('Oyun sandıkta.', 'good'))} style={{ minHeight: 70, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: on ? t.tint : C.sheet, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Paint color={on ? t.ink : C.paint} full={on} />
              <View style={{ flex: 1 }}><T v="h3">{RULE_TEXT[k].label}</T><T v="small" c={C.ink2} style={{ fontSize: 14 }}>{RULE_TEXT[k].text}</T></View>
              {on && <Check size={22} color={t.ink} strokeWidth={3} />}
            </Tap>
          );
        })}
      </View>
    </Band>
  );
}

// ── The wire ───────────────────────────────────────────────────────────────

export function WireRow({ w, dark }: { w: Wire; dark?: boolean }) {
  const v = useView();
  const me = w.from === v.me.key;
  const t = themeOf(w.from);
  const boss = v.teams.find((x) => x.key === w.from)?.manager;
  const m = v.now - w.at;
  return (
    <Animated.View entering={FadeIn.duration(180)} style={{ flexDirection: me ? 'row-reverse' : 'row', alignItems: 'flex-end', gap: 9, paddingVertical: 5 }}>
      {boss || !BOSSES[w.from] ? <TeamMark team={w.from} size={26} /> : <Face id={BOSSES[w.from].face} team={w.from} size={40} />}
      <View style={{ maxWidth: '78%', backgroundColor: me ? t.main : dark ? '#FFFFFF1F' : C.sheet, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 }}>
        <T c={me ? t.on : dark ? C.nightInk : C.ink} style={{ fontSize: 15, lineHeight: 20 }}>{lineText(w.key, w.to ? short(w.to) : undefined)}</T>
        <T c={me ? t.on : dark ? C.nightInk2 : C.ink2} style={{ fontFamily: F.tight, fontSize: 14, lineHeight: 16 }}>{`${boss ?? BOSSES[w.from]?.name ?? ''}, ${short(w.from)}`}{m > 60_000 ? `, ${span(m)} önce` : ''}</T>
      </View>
    </Animated.View>
  );
}
const GROUP: Record<LineGroup, string> = { selam: 'Selam', meydan: 'Meydan oku', tebrik: 'Kutla', yaris: 'Yarış', rakip: 'Rakibin' };
/** Ready-made lines, so nobody has to be protected from anybody. */
export function SaySheet({ open, onClose, to, race }: { open: boolean; onClose: () => void; to?: string; race?: boolean }) {
  const v = useView();
  const act = useLeague((s) => s.act);
  const groups = (race ? ['yaris', 'meydan', 'tebrik'] : ['selam', 'meydan', 'tebrik']) as LineGroup[];
  const [group, setGroup] = useState<LineGroup>(to ? 'meydan' : groups[0]);
  const duel = v.duels.find((d) => d.state === 'on' && (d.a === v.me.key || d.b === v.me.key));
  const [who, setWho] = useState<string>(to ?? (duel ? (duel.a === v.me.key ? duel.b : duel.a) : v.table.find((k) => k !== v.me.key)!));
  const target = to ?? who;
  const send = (key: string, named: boolean) => {
    onClose();
    void act({ do: 'say', line: key, ...(named ? { to: target } : {}) });
  };
  const people = v.table.filter((k) => k !== v.me.key).sort((a, b) => Number(v.teams.find((t) => t.key === b)!.human) - Number(v.teams.find((t) => t.key === a)!.human));
  return (
    <Sheet open={open} onClose={onClose} title="Telsiz" note={`Yarış başına ${SAY_PER_ROUND} söz. ${Math.max(0, SAY_PER_ROUND - v.me.said)} hakkın var.`}>
      <Seg items={groups.map((g) => ({ key: g, label: GROUP[g] }))} value={group} onChange={setGroup} />
      {!to && group !== 'selam' && group !== 'yaris' && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {people.map((k) => <Tap key={k} accessibilityRole="radio" accessibilityState={{ checked: who === k }} accessibilityLabel={teamInfo(k).name} onPress={() => setWho(k)} style={{ padding: 6, borderBottomWidth: 3, borderBottomColor: who === k ? C.ink : 'transparent' }}><TeamMark team={k} size={30} /></Tap>)}
        </View>
      )}
      <View style={{ marginTop: 8, marginHorizontal: -S.edge }}>
        {LINES.filter((x) => x.group === group).map((x) => {
          const named = x.text.includes('{to}');
          return <Tap key={x.key} feel="light" accessibilityLabel={lineText(x.key, short(target))} disabled={v.me.said >= SAY_PER_ROUND} onPress={() => send(x.key, named)} style={{ minHeight: 52, justifyContent: 'center', paddingHorizontal: S.edge, borderTopWidth: 1, borderTopColor: C.line }}><T style={{ fontSize: 16 }}>{lineText(x.key, short(target))}</T></Tap>;
        })}
      </View>
    </Sheet>
  );
}
export function WireBand() {
  const v = useView();
  const [open, setOpen] = useState(false);
  return (
    <Band title="Telsiz" right={<Btn label="Konuş" size="s" wide={false} onPress={() => setOpen(true)} />}>
      {v.wire.length ? v.wire.slice(0, 14).map((w) => <WireRow key={w.id} w={w} />) : <T c={C.ink2}>Kimse konuşmadı. İlk sözü sen söyle.</T>}
      <SaySheet open={open} onClose={() => setOpen(false)} />
    </Band>
  );
}

/** Tonight's pairs, all of them. */
export function Duels() {
  const v = useView();
  const router = useRouter();
  const list = v.duels.filter((d) => d.state === 'on');
  const old = v.duelLog.filter((d) => d.round === v.duelLog[0]?.round);
  if (!list.length && !old.length) return null;
  return (
    <Band tone="sheet" title={list.length ? 'Bu yarışın düelloları' : `${old[0].round}. yarışın düelloları`} style={{ paddingBottom: 10 }}>
      {(list.length ? list.map((d) => ({ a: d.a, b: d.b, w: null as string | null, text: d.by ? 'meydan okuma' : '' })) : old.map((d) => ({ a: d.a, b: d.b, w: d.winner as string | null, text: `${d.pos[0]}. - ${d.pos[1]}.` }))).map((d) => (
        <Tap key={d.a} accessibilityLabel={`${short(d.a)} ile ${short(d.b)}`} onPress={() => router.push(`/takim/${d.a === v.me.key ? d.b : d.a}`)} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 46, gap: 10, borderTopWidth: 1, borderTopColor: C.line }}>
          <TeamMark team={d.a} size={22} /><T style={{ flex: 1, fontFamily: d.w === d.a ? F.bold : F.medium, fontSize: 15 }} numberOfLines={1}>{short(d.a)}</T>
          <T v="cell" c={C.ink2}>{d.text || (() => { const [x, y] = h2hOf(v, d.a, d.b); return `${x}-${y}`; })()}</T>
          <T right style={{ flex: 1, fontFamily: d.w === d.b ? F.bold : F.medium, fontSize: 15 }} numberOfLines={1}>{short(d.b)}</T><TeamMark team={d.b} size={22} />
        </Tap>
      ))}
    </Band>
  );
}
