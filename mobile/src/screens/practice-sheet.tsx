/** What to drive a practice session for. Opened from the race page and straight from the garage. */
import { View } from 'react-native';
import { PARTS, PART_LABEL } from '@pitwall/shared';
import type { Program } from '@pitwall/shared';
import { ENGINEER_NAME } from '@/lib/next';
import { useLeague, useView } from '@/store/league';
import { C, S } from '@/theme';
import { Sheet } from '@/ui/sheet';
import { Go, Tap } from '@/ui/tap';
import { T } from '@/ui/text';
import { say } from '@/ui/toast';

export const PROGRAM: { key: Program; label: string; text: string }[] = [
  { key: 'setup', label: 'Ayar turu', text: 'Mühendis doğru ayarı daha dar bir bantta söyler.' },
  { key: 'long', label: 'Uzun sürüş', text: 'Lastiği öğrenirsin: yarışta daha geç biter, strateji hesabı tutar.' },
  { key: 'parts', label: 'Parça denemesi', text: 'Yeni parçalar yolda denenir: hepsinin güveni artar, biri de gelişir.' },
];

export function PracticeSheet({ session, onClose }: { session: 0 | 1 | 2 | null; onClose: () => void }) {
  const v = useView();
  const act = useLeague((s) => s.act);
  const busy = v.me.jobs.find((j) => j.kind === 'part')?.part ?? PARTS.slice().sort((a, b) => v.me.car[a].level - v.me.car[b].level)[0];
  return (
      <Sheet open={session !== null} onClose={onClose} title={`${(session ?? 0) + 1}. antrenman`} note="Ne için sürelim? Her seansta bir program.">
        <View style={{ marginHorizontal: -S.edge }}>
          {PROGRAM.map((p) => (
            <Tap key={p.key} feel="light" accessibilityLabel={`${p.label}. ${p.text}`} onPress={() => { const s = session!; onClose(); void act({ do: 'practice', session: s, program: p.key }).then((ok) => ok && say(`Araçlar döndü, veriler ${ENGINEER_NAME}'de.`, 'good')); }} style={{ paddingHorizontal: S.edge, paddingVertical: 15, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: C.line }}>
              <View style={{ flex: 1, gap: 2 }}><T v="h2">{p.label}</T><T c={C.ink2}>{p.text}{p.key === 'parts' ? ` Bugün: ${PART_LABEL[busy].toLocaleLowerCase('tr')}.` : ''}</T></View><Go color={C.ink} />
            </Tap>
          ))}
        </View>
      </Sheet>
  );
}
