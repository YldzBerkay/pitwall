/** Finding a seat: what a league looks like from outside, and the three offers a newcomer gets. */
import { rng } from './rng';
import { TEAMS } from './teams';

export interface OpenLeague {
  code: string;
  name: string;
  /** People, not bots. */
  humans: number;
  /** Teams without a person. */
  free: string[];
  round: number;
  rounds: number;
  raceAt: number;
  track: string;
  /** Races in the same evening as the one who asks. */
  near: boolean;
}
/** A real free seat. Without a league it is the first seat of one that opens now. */
export interface Offer { team: string; league: OpenLeague | null }

/** Strong, middle, weak: the choice is how hard it will be. */
const BANDS: [number, number][] = [[2, 4], [5, 8], [9, 11]];

/** One seat of each kind, in the fullest leagues of the evening first and, where there is a choice, in different ones. `seed` keeps them the same all day. */
export function offersOf(open: OpenLeague[], seed: number): Offer[] {
  const r = rng(seed);
  const near = open.filter((l) => l.near).sort((a, b) => b.humans - a.humans || a.round - b.round);
  const used = new Set<string>();
  return BANDS.map(([from, to]) => {
    const keys = TEAMS.filter((t) => t.expected >= from && t.expected <= to).map((t) => t.key);
    const fits = near.filter((l) => l.free.some((k) => keys.includes(k)));
    const league = fits.find((l) => !used.has(l.code)) ?? fits[0] ?? null;
    if (league) used.add(league.code);
    const seats = league ? keys.filter((k) => league.free.includes(k)) : keys;
    return { team: seats[Math.floor(r() * seats.length)], league };
  });
}

/** How a team stands on the pit lane: what its garage looks like and how its people behave. */
export type Strength = 'strong' | 'mid' | 'weak';
export const strengthOf = (expected: number): Strength => (expected <= 4 ? 'strong' : expected <= 8 ? 'mid' : 'weak');

/** What a team says to somebody it wants. One voice each; none of them could be said by another team. */
export const CALLS: Record<string, string> = {
  kestrel: 'Son şampiyon biziz. Hedef yine şampiyonluk.',
  vespera: 'Son şampiyonu geçebilecek bir patron arıyoruz.',
  rheinwerk: 'Arabamız hızlı, kadromuz güçlü. Patronumuz yok.',
  solaris: 'Araba hızlı ama her yarışta aynı sonucu alamıyoruz.',
  nordlys: 'Virajda iyiyiz, düzlük hızımızı artırman gerekiyor.',
  montclair: 'Orta sıradan çıkmak istiyoruz.',
  albion: 'Bütçemiz iyi. Arabayı geliştirecek birini arıyoruz.',
  kitsune: 'Sürücülerimiz genç. Onları geliştirmeni istiyoruz.',
  erguvan: 'Bütçemiz iyi, arabamız geride. Parayı arabaya yatıracak birini arıyoruz.',
  prairie: 'Lige yeni katıldık. İlk hedefimiz puan almak.',
  jaguare: 'Son sıradayız. Bizi yukarı taşıyacak birini arıyoruz.',
};

export type LobbyFilter = 'fit' | 'crowd' | 'fresh';
export function sortOpen(open: OpenLeague[], by: LobbyFilter): OpenLeague[] {
  const age = (l: OpenLeague) => l.round / l.rounds;
  const list = open.filter((l) => l.free.length > 0);
  if (by === 'crowd') return list.sort((a, b) => b.humans - a.humans || age(a) - age(b));
  if (by === 'fresh') return list.sort((a, b) => age(a) - age(b) || b.humans - a.humans);
  return list.filter((l) => l.near).sort((a, b) => (b.humans * (1 - age(b) * 1.5)) - (a.humans * (1 - age(a) * 1.5)));
}
