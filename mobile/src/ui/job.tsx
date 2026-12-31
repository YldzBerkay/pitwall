/** A job in its slot: what, how long, and the two honest ways to wait less. */
import { useState } from 'react';
import { View } from 'react-native';
import { AD_SKIPS_PER_RACE, APPROACH, FACILITY_LABEL, PART_LABEL, SKILL_LABEL, SKIPS_PER_RACE, skipPrice, teamInfo } from '@pitwall/shared';
import type { Job, LeagueView } from '@pitwall/shared';
import { Clapperboard } from 'lucide-react-native';
import { post } from '@/api/client';
import type { LeagueBody } from '@/api/types';
import { useAdReady, watchAd } from '@/lib/ads';
import { useLeague, useView } from '@/store/league';
import { useSession } from '@/store/session';
import { C, useTheme } from '@/theme';
import { Coin } from './bits';
import { Kerb } from './marks';
import { Sheet } from './sheet';
import { Btn, Tap } from './tap';
import { T } from './text';
import { clock, span, useNow } from './time';
import { say } from './toast';

export const jobTitle = (j: Pick<Job, 'kind' | 'part' | 'driverId' | 'facility' | 'target' | 'car' | 'skill' | 'session'>, v?: LeagueView): string => {
  const who = v?.me.drivers.find((d) => d.id === j.driverId)?.name.split(' ')[0];
  if (j.kind === 'part') return PART_LABEL[j.part!];
  if (j.kind === 'future') return 'Gelecek sezonun arabası';
  if (j.kind === 'train') return `${who ?? 'Sürücü'}, ${SKILL_LABEL[j.skill!].toLocaleLowerCase('tr')}`;
  if (j.kind === 'crew') return 'Pit antrenmanı';
  if (j.kind === 'build') return FACILITY_LABEL[j.facility!];
  if (j.kind === 'spy') return `${teamInfo(j.target!).short} garajında`;
  if (j.kind === 'test') return 'Gizli test';
  if (j.kind === 'practice') return `${j.session! + 1}. antrenman`;
  if (j.kind === 'engine') return `${j.car! + 1}. araca motor`;
  if (j.kind === 'paint') return 'Yeni boya';
  return `${j.car! + 1}. araç onarımı`;
};

export function JobLine({ job, note }: { job: Job; note?: string }) {
  const v = useView();
  const now = useNow(1000);
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const left = Math.max(0, job.endsAt - now);
  const share = 1 - left / Math.max(1, job.endsAt - job.startedAt);
  return (
    <>
      <Tap accessibilityLabel={`${jobTitle(job, v)}, ${span(left)} kaldı. Hızlandırma seçenekleri`} onPress={() => setOpen(true)} style={{ gap: 8, minHeight: 58, justifyContent: 'center' }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
          <T v="h3" numberOfLines={1} style={{ flexShrink: 1 }}>{jobTitle(job, v)}</T>
          <T v="row" c={t.ink}>{left > 0 ? clock(left) : 'Bitti'}</T>
        </View>
        <Kerb value={share} />
        {note ?? (job.approach ? APPROACH[job.approach].label : '') ? <T v="small" c={C.ink2}>{note ?? APPROACH[job.approach!].label}</T> : null}
      </Tap>
      <SkipSheet job={job} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function SkipSheet({ job, open, onClose }: { job: Job; open: boolean; onClose: () => void }) {
  const v = useView();
  const now = useNow(1000);
  const { home } = useSession();
  const [busy, setBusy] = useState<'ad' | 'jeton' | null>(null);
  const left = Math.max(0, job.endsAt - now);
  const price = skipPrice(job, now);
  const jeton = home?.profile.jeton ?? 0;
  const adsLeft = Math.min(AD_SKIPS_PER_RACE - v.me.adSkips, home?.ads.left ?? 0);
  const skipsLeft = v.config.fair ? 0 : SKIPS_PER_RACE - v.me.skips;
  const id = v.id;
  useAdReady(open && left > 0 && adsLeft > 0);
  const ad = async () => {
    if (!home) return;
    setBusy('ad');
    const r = await watchAd({ placement: 'skip', league: id, job: job.id }, home.profile.id);
    setBusy(null);
    if (!r.ok) return say(r.text, 'bad');
    say('30 dakika kısaldı.', 'good');
    void useSession.getState().refresh();
    void useLeague.getState().load(id, true);
    onClose();
  };
  const pay = async () => {
    setBusy('jeton');
    const r = await post<LeagueBody>('/league/skip', { id, job: job.id, price });
    setBusy(null);
    if (!r.ok) return say(r.text, 'bad');
    useLeague.getState().take(r.data);
    say('İş bitti.', 'good');
    onClose();
  };
  return (
    <Sheet open={open && left > 0} onClose={onClose} title={jobTitle(job, v)} note={`${span(left)} kaldı. Beklemek ücretsiz.`}>
      <View style={{ gap: 12, paddingBottom: 6 }}>
        <Btn label={busy === 'ad' ? 'Reklam yükleniyor' : 'Reklam izle, 30 dk kısalt'} note={`${Math.max(0, adsLeft)} hak`} kind="quiet" icon={<Clapperboard size={20} color={adsLeft > 0 ? C.ink : C.ink3} />} disabled={!!busy || adsLeft <= 0} onPress={ad} />
        {v.config.fair ? <T v="small" c={C.ink2}>Bu ligde jetonla kısaltma kapalı.</T> : (
          <Btn label={busy === 'jeton' ? 'Bitiriliyor' : 'Şimdi bitir'} note={`${price} jeton`} kind="dark" icon={<Coin size={20} />} disabled={!!busy || skipsLeft <= 0 || jeton < price} onPress={pay} />
        )}
        {!v.config.fair && <T v="small" c={C.ink2}>{skipsLeft <= 0 ? 'Bu yarış için jeton hakkın doldu.' : jeton < price ? `Hesabında ${jeton} jeton var.` : `Yarış başına en çok ${SKIPS_PER_RACE} kez. Hesabında ${jeton} jeton var.`}</T>}
      </View>
    </Sheet>
  );
}
