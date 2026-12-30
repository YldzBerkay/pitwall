/** The three on the steps, each step in the colour of its team. */
import { View } from 'react-native';
import { lastName, num, teamInfo } from '@pitwall/shared';
import type { RaceResultRow } from '@pitwall/shared';
import { C, F } from '@/theme';
import { useColumn } from '@/ui/layout';
import { T } from '@/ui/text';
import { CAST } from './assets';
import { Figure } from './figures';
import { Bust } from './portrait';

/** `plain`: only the people and their steps, the names stand elsewhere. */
export function Podium({ rows, plain }: { rows: RaceResultRow[]; plain?: boolean }) {
  const width = useColumn();
  const w = (Math.min(width, 520) - 32) / 3;
  const step = [84, 56, 44];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
      {[1, 0, 2].map((i) => {
        const r = rows[i];
        if (!r) return null;
        const team = teamInfo(r.team);
        const full = `${r.face}_full`;
        return (
          <View key={i} style={{ flex: 1, alignItems: 'center' }}>
            {CAST[full] ? <Figure id={full} team={r.team} height={w * 1.5} /> : <Bust id={r.face} team={r.team} width={w} height={w * 1.02} />}
            <View style={{ alignSelf: 'stretch', height: step[i], backgroundColor: team.primary, alignItems: 'center', paddingTop: 7 }}><T c={team.on} style={{ fontFamily: F.wide, fontSize: i ? 24 : 32, lineHeight: i ? 28 : 36 }}>{i + 1}</T></View>
            {!plain && <><T v="strong" center numberOfLines={1} style={{ marginTop: 9 }}>{lastName(r.driver)}</T>
            <T v="small" c={C.ink2} tab style={{ fontSize: 14 }}>{i === 0 ? team.short : `+${num(r.gap ?? 0, 1)}`}</T></>}
          </View>
        );
      })}
    </View>
  );
}
