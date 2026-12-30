/** One of the player's own teams, seen from outside: what waits there and what comes next. */
import type { Card } from '@/api/types';
import { span } from '@/ui/time';

/** The one thing that waits for the player in this garage, in two or three words. */
export const waitsIn = (c: Card): string | null => (c.step === 2 ? 'Yarış sürüyor' : c.parcels > 0 ? `${c.parcels} iş bitti` : c.phase === 'racing' && c.step === 0 && !c.planned ? 'Yarış planı bekliyor' : null);
export const nextIn = (c: Card, now: number): string => (c.phase !== 'racing' ? 'Kış arası' : c.step === 2 ? 'Yarış şu an sürüyor' : `${c.step === 0 ? 'Sıralama' : 'Yarış'} ${span((c.step === 0 ? c.qualiAt : c.raceAt) - now)} sonra`);
