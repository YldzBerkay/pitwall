/**
 * What kind of driver somebody is. Some are quickest over a single lap and
 * fade on Sunday, others start further back and come through; the rest of the
 * character is read from the skills. The name decides about the single lap, so
 * a driver is the same person in every league and in every season.
 */
import { overall } from './economy';
import { clamp, gauss, mix, rng } from './rng';
import type { Driver, SkillKey } from './types';

type Who = Pick<Driver, 'name' | 'skills'>;

/** Points of pace a driver finds on one lap (+) or over a race distance (-). */
export function oneLap(d: Pick<Driver, 'name'>): number {
  return clamp(Math.round(gauss(rng(mix(7, 'tek tur', d.name))) * 3.4), -7, 7);
}
/** What counts in qualifying, and what counts in the race. */
export const qualiPace = (d: Who): number => d.skills.pace + oneLap(d);
export const racePace = (d: Who): number => d.skills.pace - oneLap(d) * 0.5;

export type StyleKey = 'quali' | 'race' | 'tyre' | 'craft' | 'wet' | 'start' | 'focus' | 'wild' | 'even';
export const STYLE: Record<StyleKey, { label: string; text: string }> = {
  quali: { label: 'Sıralama ustası', text: 'Tek turda çok hızlı, uzun yarışta hızı düşer.' },
  race: { label: 'Yarış ustası', text: 'Sıralamada geride kalır, yarışta toparlar.' },
  tyre: { label: 'Lastik ustası', text: 'Aynı lastikle rakiplerinden uzun gider.' },
  craft: { label: 'Geçiş ustası', text: 'Rakibini rahat geçer, yerini kolay vermez.' },
  wet: { label: 'Yağmur ustası', text: 'Yağmurda rakiplerinden hızlı.' },
  start: { label: 'Kalkış ustası', text: 'İlk turda sıra kazanır.' },
  focus: { label: 'Hatasız sürücü', text: 'Az hata yapar, az kaza yapar.' },
  wild: { label: 'Riskli sürücü', text: 'Rakiplerinden çok hata ve kaza yapar.' },
  even: { label: 'Dengeli sürücü', text: 'Ne çok güçlü ne de zayıf bir yanı var.' },
};

/** How far apart drivers usually lie in a skill. */
const USUAL: Partial<Record<SkillKey, number>> = { craft: 4.5, tyre: 4.5, focus: 4.5, wet: 6.5, start: 6.5 };

/** The one thing that sets this driver apart most. */
export function styleOf(d: Who): StyleKey {
  const lap = oneLap(d);
  const own = overall(d);
  const far = (k: SkillKey) => (d.skills[k] - own) / USUAL[k]!;
  const list: [StyleKey, number][] = [
    ['quali', lap / 3.1], ['race', -lap / 3.1], ['tyre', far('tyre')], ['craft', far('craft')], ['wet', far('wet') * 0.9], ['start', far('start') * 0.8], ['focus', far('focus')], ['wild', -far('focus') * 0.85],
  ];
  const [key, how] = list.sort((a, b) => b[1] - a[1])[0];
  return how >= 0.95 ? key : 'even';
}
