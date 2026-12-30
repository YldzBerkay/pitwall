/** Taking a seat: the account if there is none yet, the seat itself, and the garage behind it. */
import { post } from '@/api/client';
import { useLeague } from '@/store/league';
import { useSession } from '@/store/session';

export const NAMES = ['Geç Fren', 'Son Viraj', 'Taze Lastik', 'Sessiz Telsiz', 'Mor Sektör', 'Temiz Hava', 'Erken Pit', 'Kuru Hat', 'Beşinci Işık', 'Uzun Düzlük', 'Çift Duruş', 'Kerb Ustası', 'İlk Cep', 'Damalı', 'Yağmur Usta', 'Gece Vardiyası'];
export const cleanName = (name: string): string => name.trim().replace(/\s+/g, ' ');

/** Returns what went wrong, or null when the garage is open. `name` is only asked of somebody new. */
export interface Founding { name: string; raceHour: number; length: string; fair: boolean; pay: string }
export async function takeSeat({ team, code, name, found }: { team: string; code?: string; name?: string; /** the league does not exist yet: it opens with this seat */ found?: Founding }): Promise<string | null> {
  if (!useSession.getState().token) {
    useLeague.getState().clear();
    const r = await useSession.getState().startAsGuest(name ?? NAMES[0]);
    if (!r.ok) return r.text;
  }
  const r = found ? await post<{ id: string }>('/league/create', { ...found, team, utcOffset: -new Date().getTimezoneOffset() }) : code ? await post<{ id: string }>('/league/join', { code, team }) : await post<{ id: string }>('/league/quick', { team, utcOffset: -new Date().getTimezoneOffset() });
  if (!r.ok) return r.text;
  // `refresh` keeps the league on the screen only if it already knows it: it is named again afterwards.
  useSession.getState().open(r.data.id);
  await useSession.getState().refresh();
  useSession.getState().open(r.data.id);
  await useLeague.getState().load(r.data.id);
  return null;
}
