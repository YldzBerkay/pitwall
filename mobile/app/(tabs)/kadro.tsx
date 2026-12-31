import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { useLayout, usePage } from '@/ui/layout';
import { CREW_HOURS, ROLES, ROLE_LABEL, ROLE_TEXT, SKILL_LABEL, STYLE, crewCost, driverValue, lastName, money, num, overall, seatDrivers, stopTime, styleOf } from '@pitwall/shared';
import type { Driver, StaffRole } from '@pitwall/shared';
import { Bust, Face } from '@/scene/portrait';
import { DriverSheet, powers } from '@/screens/driver';
import { Plaque, MarketStrip } from '@/screens/market-strip';
import { Offers } from '@/screens/paddock';
import { useLeague, useView } from '@/store/league';
import { C, F, S, useTheme } from '@/theme';
import { JobLine } from '@/ui/job';
import { Board, Paint, Tag } from '@/ui/marks';
import { Band, Page } from '@/ui/screen';
import { Sheet } from '@/ui/sheet';
import { Btn, Go, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { span, useNow } from '@/ui/time';

/** Two drivers against each other: the better one of each pair is painted. */
function Pair({ a, b }: { a: Driver; b: Driver }) {
  const t = useTheme();
  const other = powers(b);
  const own = powers(a);
  const rows = [...own.map((p, i) => ({ l: p.label, x: p.value, y: other[i].value, lo: 40 })), { l: 'Form', x: a.form, y: b.form, lo: 0 }, { l: 'Enerji', x: Math.round(a.energy), y: Math.round(b.energy), lo: 0 }];
  const share = (n: number, lo: number) => `${Math.max(3, ((n - lo) / (100 - lo)) * 100)}%` as const;
  return (
    <View>
      <View style={{ flexDirection: 'row', gap: 18, marginBottom: 10 }}>
        {[a, b].map((d, i) => { const s = STYLE[styleOf(d)]; return <View key={d.id} style={{ flex: 1 }}><T right={i === 1} c={t.ink} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ fontFamily: F.say, fontSize: 20, lineHeight: 24 }}>{s.label}</T><T right={i === 1} c={C.ink2} style={{ fontFamily: F.lean, fontSize: 16, lineHeight: 19 }}>{s.text}</T></View>; })}
      </View>
      {rows.map((r, i) => (
        <View key={r.l} accessible accessibilityLabel={`${r.l}: ${r.x} ve ${r.y}`} style={{ flexDirection: 'row', alignItems: 'center', height: 34, marginTop: i === own.length ? 9 : 0, borderTopWidth: i === own.length ? 1 : 0, borderTopColor: C.line }}>
          <T tab style={{ width: 30, fontFamily: r.x >= r.y ? F.tightBold : F.tight, fontSize: 17, lineHeight: 21 }}>{r.x}</T>
          <View style={{ flex: 1, height: 10, backgroundColor: '#E4E5DF', alignItems: 'flex-end' }}><View style={{ height: 10, width: share(r.x, r.lo), backgroundColor: r.x >= r.y ? t.ink : '#A9ABAF' }} /></View>
          <T center numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ width: 102, fontFamily: F.medium, fontSize: 14.5 }}>{r.l}</T>
          <View style={{ flex: 1, height: 10, backgroundColor: '#E4E5DF' }}><View style={{ height: 10, width: share(r.y, r.lo), backgroundColor: r.y >= r.x ? t.ink : '#A9ABAF' }} /></View>
          <T tab right style={{ width: 30, fontFamily: r.y >= r.x ? F.tightBold : F.tight, fontSize: 17, lineHeight: 21 }}>{r.y}</T>
        </View>
      ))}
    </View>
  );
}

const Add = ({ color = '#FFFFFF' }: { color?: string }) => <Svg width={20} height={20} viewBox="0 0 24 24"><Path d="M12 4v16M4 12h16" stroke={color} strokeWidth={3} /></Svg>;

export default function Squad() {
  const v = useView();
  const t = useTheme();
  const router = useRouter();
  const now = useNow(5000);
  const { top: safe } = useLayout();
  const page = usePage(true, 0.48);
  const width = page.head;
  const top = page.wide ? 6 : safe;
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const [open, setOpen] = useState<string | null>(null);
  const [role, setRole] = useState<StaffRole | null>(null);
  const [a, b] = seatDrivers(v.me);
  const bench = v.me.drivers.filter((d) => d !== a && d !== b);
  const crewJob = v.me.jobs.find((j) => j.kind === 'crew');
  const staff = role ? v.me.staff[role] : null;
  // Shoulders and air above: the two share the wall, they do not fill it.
  const face = page.wide ? Math.min(page.height * 0.62, width * 0.68) : Math.min(210, width * 0.5);
  const button = (d: Driver) => {
    const job = v.me.jobs.find((j) => j.driverId === d.id);
    return (
      <View style={{ flex: 1 }}>
        {job ? <Tap accessibilityLabel={`${d.name}, ${SKILL_LABEL[job.skill!]} çalışıyor`} onPress={() => setOpen(d.id)} style={{ height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}><T v="small">{SKILL_LABEL[job.skill!]}</T><Tag text={span(job.endsAt - now)} style={{ alignSelf: 'center' }} /></Tap>
          : <Btn label={d.injured ? 'Sakat' : 'Çalıştır'} kind="quiet" size="s" onPress={() => setOpen(d.id)} />}
      </View>
    );
  };
  return (
    <Page tab share={0.48} head={<>
      <View style={{ height: page.wide ? undefined : top + 34 + face, flexGrow: page.wide ? 1 : 0, flexDirection: 'row', backgroundColor: t.main }}>
        <View style={{ position: 'absolute', left: '50%', right: 0, top: 0, bottom: 0, backgroundColor: t.floor }} />
        {[a, b].map((d, i) => <View key={d.id} style={{ flex: 1, justifyContent: 'flex-end', overflow: 'hidden' }}><Tap accessibilityLabel={`${d.name}. Aç`} onPress={() => setOpen(d.id)}><Bust id={d.face} team={v.me.key} width={width / 2} height={face} fade={!!d.injured} alive head={0.5} /></Tap>{d.last || d.rookie === v.season ? <View style={{ position: 'absolute', bottom: 8, pointerEvents: 'none', ...(i ? { right: S.edge } : { left: S.edge }) }}><Plaque text={d.last ? 'SON SEZONU' : 'ÇAYLAK'} bg={d.last ? C.laneInk2 : C.wait} /></View> : null}</View>)}
        <View style={{ position: 'absolute', left: S.edge, right: 4, top: top + 4, height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pointerEvents: 'box-none' }}>
          <T v="h1" c={t.on} accessibilityRole="header">Kadro</T>
          <Tap accessibilityLabel="Pazara git" onPress={() => router.push('/pazar')} style={{ height: 42, marginRight: 8, paddingLeft: 14, paddingRight: 10, borderRadius: 5, backgroundColor: t.tab, flexDirection: 'row', alignItems: 'center', gap: 5 }}><T c={t.onTab} style={{ fontFamily: F.say, fontSize: 20, lineHeight: 24 }}>Pazar</T><Go color={t.onTab} size={18} /></Tap>
        </View>
      </View>
      <View style={{ backgroundColor: t.second, height: 66, flexDirection: 'row', alignItems: 'center', paddingHorizontal: S.edge, gap: 8 }}>
        <View style={{ flex: 1 }}><T c={t.onSecond} style={{ fontFamily: F.medium, fontSize: 14, lineHeight: 18 }}>{a.name.split(' ')[0]}, {a.age}</T><T c={t.onSecond} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontFamily: F.wideBold, fontSize: 20, lineHeight: 23 }}>{lastName(a.name)}</T></View>
        <T c={t.onSecond} style={{ fontFamily: F.wide, fontSize: 41, lineHeight: 48}}>{overall(a)}</T><View style={{ width: 2, height: 28, marginHorizontal: 8, opacity: 0.35, backgroundColor: t.onSecond }} /><T c={t.onSecond} style={{ fontFamily: F.wide, fontSize: 41, lineHeight: 48}}>{overall(b)}</T>
        <View style={{ flex: 1, alignItems: 'flex-end' }}><T c={t.onSecond} style={{ fontFamily: F.medium, fontSize: 14, lineHeight: 18 }}>{b.name.split(' ')[0]}, {b.age}</T><T c={t.onSecond} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontFamily: F.wideBold, fontSize: 20, lineHeight: 23 }}>{lastName(b.name)}</T></View>
      </View>
      </>}>
      <Offers first />
      <MarketStrip />
      <Band style={{ paddingTop: 14, paddingBottom: 16 }}><Pair a={a} b={b} /><View style={{ flexDirection: 'row', gap: 14, marginTop: 14 }}>{button(a)}{button(b)}</View></Band>
      <Band tone="asphalt" title="Yedekler">
        <View style={{ flexDirection: 'row', gap: 14 }}>
          {[0, 1].map((i) => {
            const d = bench[i];
            const listed = d && v.market.find((m) => m.person.id === d.id);
            return (
              <View key={i} style={{ flex: 1 }}>
                <Tap accessibilityLabel={d ? `${d.name}, gücü ${overall(d)}` : 'Boş yedek yeri, pazardan sürücü al'} onPress={() => (d ? setOpen(d.id) : router.push('/pazar'))} style={{ height: 104, justifyContent: 'center' }}>
                  <Paint color="#FFFFFF" />
                  {d ? <View style={{ flexDirection: 'row', alignItems: 'flex-end', flex: 1, paddingLeft: 6 }}><Bust id={d.face} team={v.me.key} width={70} height={88} /><View style={{ flex: 1, paddingBottom: 14, paddingLeft: 4 }}><T c="#FFFFFF" style={{ fontFamily: F.wideBold, fontSize: 21.5, lineHeight: 25 }}>{overall(d)}</T><T v="strong" c="#FFFFFF" numberOfLines={1}>{lastName(d.name)}</T><T v="small" c={C.asphaltInk2} numberOfLines={1}>{listed ? 'Satışta' : money(driverValue(d))}</T></View></View>
                    : <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}><Add /><T v="h3" c="#FFFFFF">Sürücü al</T></View>}
                </Tap>
              </View>
            );
          })}
        </View>
        <T v="h2" c="#FFFFFF" style={{ marginTop: 26, marginBottom: 14 }}>Teknik ekip</T>
        <View style={{ flexDirection: 'row', gap: 9 }}>
          {ROLES.map((r) => {
            const s = v.me.staff[r];
            return (
              <View key={r} style={{ flex: 1 }}>
                <Tap accessibilityLabel={`${ROLE_LABEL[r]}: ${s ? `${s.name}, ${s.skill}` : 'boş'}`} onPress={() => setRole(r)} style={{ alignItems: 'center' }}>
                  <View style={{ alignSelf: 'stretch', height: 70, alignItems: 'center', justifyContent: s ? 'flex-end' : 'center' }}><Paint color="#FFFFFF" />{s ? <Bust id={s.face} team={v.me.key} width={72} height={62} /> : <Add />}</View>
                  <T c="#FFFFFF" style={{ fontFamily: F.wideBold, fontSize: s ? 18 : 15, lineHeight: 24, marginTop: 4 }}>{s ? s.skill : 'Ekle'}</T>
                  <T c={C.asphaltInk2} numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.tight, fontSize: 14.5, lineHeight: 17 }}>{ROLE_LABEL[r]}</T>
                </Tap>
              </View>
            );
          })}
        </View>
      </Band>
      <Band>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18, rowGap: 10, alignItems: 'center' }}>
          <Board text={`${num(stopTime(v.me.crew), 2)} sn`} size={34} />
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 150, gap: 8 }}><T v="h2">Pit ekibi</T>{crewJob ? <JobLine job={crewJob} note="" /> : <Btn label="Çalıştır" note={width < 300 ? money(crewCost(v.me.crew)) : `${CREW_HOURS} sa, ${money(crewCost(v.me.crew))}`} kind="quiet" size="s" disabled={busy || v.phase !== 'racing' || v.me.money < crewCost(v.me.crew)} onPress={() => void act({ do: 'crew' })} />}</View>
        </View>
      </Band>
      <DriverSheet d={v.me.drivers.find((d) => d.id === open) ?? null} onClose={() => setOpen(null)} />
      <Sheet open={role !== null} onClose={() => setRole(null)} title={role ? ROLE_LABEL[role] : ''} note={role ? ROLE_TEXT[role] : ''} foot={<><Btn label={staff ? 'Daha iyisini ara' : 'Pazarda ara'} onPress={() => { setRole(null); router.push({ pathname: '/pazar', params: { tab: 'staff' } }); }} />{staff ? <Btn label="İşten çıkar" kind="quiet" size="s" onPress={() => { setRole(null); void act({ do: 'fire', person: staff.id }); }} /> : null}</>}>
        {staff ? <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}><Face id={staff.face} team={v.me.key} size={96} /><View style={{ flex: 1 }}><T v="h2">{staff.name}</T><T c={C.ink2}>{staff.age} yaşında. Yetkinliği {staff.skill}. Yarış başına {money(staff.wage)}.</T></View></View> : <T>Bu görevde kimse yok. Personel alırsan takım güçlenir.</T>}
      </Sheet>
    </Page>
  );
}
