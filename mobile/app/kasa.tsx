import { View } from 'react-native';
import { FACILITY_LABEL, PART_LABEL, RULE_TEXT, brandOf, driverWage, money, questionOf, teamInfo } from '@pitwall/shared';
import type { FacilityKey, Finance, PartKey, RuleKey } from '@pitwall/shared';
import { useView } from '@/store/league';
import { C, useTheme } from '@/theme';
import { Empty, Head, Page, Part } from '@/ui/screen';
import { T } from '@/ui/text';
import { needLeague } from '@/ui/need';

const NAME: Record<Finance['kind'], string> = {
  prize: 'Yarış ödülü', sponsor: 'Sponsor', objective: 'Hedef primi', wages: 'Maaş ve işletme', part: 'Parça işi', train: 'Antrenman', crew: 'Pit çalışması', build: 'İnşaat', spy: 'Casus', repair: 'Onarım', buy: 'Transfer', sell: 'Satış', signing: 'İmza', start: 'Sezon bütçesi', leader: 'Lider primi', daily: 'Günün listesi', ad: 'Reklam primi', break: 'Kış arası', duel: 'Düello', rule: 'Oylanan kural', event: 'Günün kararı', engine: 'Yeni motor', fine: 'Kural dışı parça cezası', protest: 'İtiraz',
};
const note = (f: Finance): string => {
  if (!f.note) return '';
  if (f.kind === 'part' || f.kind === 'fine') return f.note === 'future' ? 'gelecek sezon' : PART_LABEL[f.note as PartKey] ?? '';
  if (f.kind === 'duel' || f.kind === 'protest') return teamInfo(f.note).short;
  if (f.kind === 'rule') return RULE_TEXT[f.note as RuleKey]?.label ?? '';
  if (f.kind === 'event') return questionOf(f.note)?.title.replace('{d} ', '') ?? '';
  if (f.kind === 'engine') return `${f.note}. araç`;
  if (f.kind === 'spy' && f.note === 'perde') return 'perde';
  if (f.kind === 'build') return FACILITY_LABEL[f.note as FacilityKey] ?? '';
  if (f.kind === 'sponsor' || f.kind === 'signing') return brandOf(f.note).name;
  if (f.kind === 'spy') return teamInfo(f.note).short;
  return f.note;
};

function Money() {
  const v = useView();
  const t = useTheme();
  const wages = v.me.drivers.reduce((s, d) => s + driverWage(d), 0) + Object.values(v.me.staff).reduce((s, x) => s + (x?.wage ?? 0), 0);
  const fees = Object.values(v.me.sponsors).reduce((s, d) => s + (d?.fee ?? 0), 0);
  const rounds = [...new Set(v.me.finance.map((f) => f.round))];
  return (
      <Page pad share={0.36} head={<Head title="Kasa" note="Bu para sezon sonunda sıfırlanır. Harcamaktan korkma."><T c={t.on} style={{ fontFamily: 'Archivo-WideBlack', fontSize: 46, lineHeight: 50, letterSpacing: -1.6, marginTop: 6 }}>{money(v.me.money)}</T></Head>}>
        <View style={{ flexDirection: 'row', gap: 18 }}>
          <View style={{ flex: 1 }}><T v="small" c={C.ink2}>Sponsordan, yarış başına</T><T v="num" c={C.good}>+{money(fees)}</T></View>
          <View style={{ flex: 1 }}><T v="small" c={C.ink2}>Maaşlar, yarış başına</T><T v="num" c={C.bad}>−{money(wages)}</T></View>
        </View>
        {rounds.length === 0 && <Empty title="Defter boş" text="İlk harcamanla başlar." />}
        {rounds.map((r) => {
          const list = v.me.finance.filter((f) => f.round === r);
          const sum = list.reduce((s, f) => s + f.amount, 0);
          return (
            <Part key={r} title={r === 0 ? 'Sezon başı' : `${r}. yarış`} right={`${sum >= 0 ? '+' : ''}${money(sum)}`}>
              {list.map((f, i) => (
                <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                  <T style={{ flexShrink: 1 }} numberOfLines={1}>{NAME[f.kind]}{note(f) ? <T c={C.ink2}>, {note(f)}</T> : null}</T>
                  <T v="row" c={f.amount > 0 ? C.good : C.ink}>{f.amount > 0 ? '+' : ''}{money(f.amount)}</T>
                </View>
              ))}
            </Part>
          );
        })}
      </Page>
  );
}

export default needLeague(Money);
