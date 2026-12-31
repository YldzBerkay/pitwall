import type { LeagueView, LiveView, Look, Pack, Rank } from '@pitwall/shared';
import type { AvatarLook } from '@/scene/look';

export interface Profile { id: string; nickname: string; nicknameBase: string; nicknameTag: string; country: string | null; region: string | null; jeton: number; xp: number; createdAt: string }
export interface Card {
  id: string; code: string; name: string; isPrivate: boolean; team: string; phase: 'racing' | 'break' | 'closed'; step: 0 | 1 | 2; season: number; round: number; rounds: number; track: string;
  practice: [number, number, number]; qualiAt: number; raceAt: number; endAt: number; nextSeasonAt: number | null; position: number; points: number; goal: number; money: number; parcels: number; tasks: number; planned: boolean; humans: number;
  jobs: { id: string; kind: string; endsAt: number }[]; lap: number; /** the player's own paint */ look: Look | null;
}
export interface Home {
  now: number; /** the account has a key besides this phone */ linked: boolean; profile: Profile; avatar: AvatarLook | null; slots: number; maxSlots: number; leagues: Card[]; rank: { rank: Rank; index: number; next: Rank | null; share: number }; streak: { streak: number; streak_day: string | null };
  ads: { left: number; jetonLeft: number; /** ads for a league of one's own still open today */ leagueLeft?: number; ticket: number; ticketOf: number }; prices: { league: number; slot: number; packs: Pack[] };
}
export type SetupWord = 'bilinmiyor' | 'kusursuz' | 'iyi' | 'idare eder' | 'uzak';
export interface LeagueBody { code: string; setup: SetupWord; dailyMoney: number; view: LeagueView; jeton?: number }
export interface LiveBody { live: LiveView | null; step: 0 | 1 | 2; round: number; /** teams whose managers are at the pit wall now */ watching: string[] }
export interface Peek {
  id: string; code: string; name: string; raceHour: number; utcOffset: number; length: 'sprint' | 'normal' | 'full'; fair: boolean; season: number; round: number; rounds: number; phase: string; raceAt: number; track: string;
  teams: { key: string; manager: string | null; free: boolean; expected: number; goal: number; position: number; money: number; drivers: { name: string; face: string; overall: number }[] }[];
}
export interface CabinetRow { league: string; team: string; season: number; pos: number; goal: number; expected: number; points: number; jeton: number; at: number }
export interface CareerBody {
  career: { races: number; wins: number; podiums: number; poles: number; fastest: number; points: number; targets: number; seasons: number; titles: number; streak: number; best_streak: number; cabinet: CabinetRow[] } | null;
  ledger: { amount: number; reason: string; created_at: string }[]; top: { name: string; xp: number; country: string | null; titles: number }[]; place: number;
}
export interface AuthBody { token: string; isNew: boolean; user: Profile }
