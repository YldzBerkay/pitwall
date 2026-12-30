import { View } from 'react-native';
import { FACILITIES, FACILITY_LABEL, FACILITY_TEXT, MAX_FACILITY, UPKEEP, buildCost, buildHours, money } from '@pitwall/shared';
import { useLeague, useView } from '@/store/league';
import { C, useTheme } from '@/theme';
import { JobLine } from '@/ui/job';
import { Slot } from '@/ui/marks';
import { Body, Head, Part } from '@/ui/screen';
import { Btn } from '@/ui/tap';
import { T } from '@/ui/text';
import { span } from '@/ui/time';
import { needLeague } from '@/ui/need';

function Facilities() {
  const v = useView();
  const t = useTheme();
  const act = useLeague((s) => s.act);
  const busy = useLeague((s) => s.busy);
  const job = v.me.jobs.find((j) => j.kind === 'build');
  const total = FACILITIES.reduce((s, f) => s + v.me.facilities[f], 0);
  const left = v.rounds.length - v.round + 1;
  return (
    <View style={{ flex: 1 }}>
      <Head title="Tesisler" note={`${money(v.me.money)} bütçe. İşletme gideri yarış başına ${money(total * UPKEEP)}.`} />
      <Body>
        {job ? <Slot on><JobLine job={job} note={`${v.me.facilities[job.facility!] + 1}. seviyeye çıkıyor`} /></Slot> : <T c={C.ink2}>Aynı anda tek inşaat yapılır. Erken kurulan tesis sezon boyunca çalışır: {left} yarış var.</T>}
        {FACILITIES.map((f, i) => {
          const level = v.me.facilities[f];
          const to = level + 1;
          const top = level >= MAX_FACILITY;
          return (
            <Part key={f} style={{ marginTop: i ? 0 : 20, paddingVertical: 20, borderTopWidth: 1, borderTopColor: C.line }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}><T v="h2">{FACILITY_LABEL[f]}</T><T v="num" c={t.ink}>{level}/{MAX_FACILITY}</T></View>
              <View style={{ flexDirection: 'row', gap: 5, marginTop: 9 }}>{Array.from({ length: MAX_FACILITY }, (_, n) => <View key={n} style={{ flex: 1, height: 9, backgroundColor: n < level ? t.ink : job?.facility === f && n === level ? '#FFD23F' : '#DEDED8' }} />)}</View>
              <T c={C.ink2} style={{ marginTop: 10 }}>{FACILITY_TEXT[f]}</T>
              {top ? <T v="strong" c={C.good} style={{ marginTop: 10 }}>En üst seviyede</T> : job?.facility === f ? null : (
                <Btn label={`${to}. seviyeye çıkar`} note={`${money(buildCost(to))}, ${span(buildHours(to) * 3_600_000)}`} kind="quiet" size="s" style={{ marginTop: 12 }} disabled={busy || !!job || v.me.money < buildCost(to) || v.phase !== 'racing'} onPress={() => void act({ do: 'build', facility: f })} />
              )}
            </Part>
          );
        })}
      </Body>
    </View>
  );
}

export default needLeague(Facilities);
