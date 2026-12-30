/**
 * The look of the game (docs/v2/tasarim.md, section 8): the team's colour is
 * the world, the work lies on a light sheet, and road paint is the only
 * ornament.
 */
import { createContext, useContext } from 'react';
import { teamInfo } from '@pitwall/shared';
import type { Compound, Look } from '@pitwall/shared';
import { alpha, blend, contrast, dull, readable } from './color';

export const C = {
  sheet: '#F3F3F0', card: '#FFFFFF', line: '#DBDBD5', faint: '#E9E9E4', ink: '#17181A', ink2: '#5E6064', ink3: '#7C7E83',
  good: '#0E7444', bad: '#C8321F', jeton: '#F2B22E', wet: '#2D78D6', /** flags and the safety car, nothing else */ warn: '#FFC21A',
  asphalt: '#2C2D31', asphaltInk2: '#C9CBD0', paint: '#B9BAB4',
  nightInk: '#F6F6F3', nightInk2: '#C3C6CC', up: '#4FD08A', down: '#FF8B7A',
  /** the pit lane at night, and the one colour that means "this waits for you" */ lane: '#14191B', laneInk2: '#DCE2E4', laneInk3: '#A9B4B9', wait: '#D7F05B', paper: '#F1F3F2',
} as const;
export const TYRE: Record<Compound, { c: string; on: string; letter: string }> = {
  soft: { c: '#E5342B', on: '#FFFFFF', letter: 'Y' }, medium: { c: '#F0B400', on: '#17181A', letter: 'O' }, hard: { c: '#E4E6E8', on: '#17181A', letter: 'S' }, inter: { c: '#25A55A', on: '#FFFFFF', letter: 'G' }, wet: { c: '#2D78D6', on: '#FFFFFF', letter: 'I' },
};
/** Two voices. Big Shoulders is the pit lane: titles, buttons, numbers, what people say. Archivo is the paper: anything longer than a line. */
export const F = {
  wide: 'Shoulders-Black', wideBold: 'Shoulders-Black', tight: 'Shoulders-Medium', tightBold: 'Shoulders-Bold', say: 'Shoulders-Black', big: 'Shoulders-Bold', lean: 'Shoulders-Medium',
  text: 'Archivo-TextRegular', medium: 'Archivo-TextMedium', bold: 'Archivo-TextBold', /** cut out of a board: names of teams and what hangs on a wall */ sign: 'NoBills-ExtraBold',
} as const;
export const S = { edge: 16, gap: 12, r: 6 } as const;

export interface TeamTheme {
  key: string | null;
  /** The world: scene and header. */
  main: string;
  on: string;
  onSoft: string;
  second: string;
  onSecond: string;
  accent: string;
  deep: string;
  /** The team's colour as text or button on the light sheet. */
  ink: string;
  /** A breath of the team on the sheet. */
  tint: string;
  /** The lighter stripe of the team's kerb. */
  pale: string;
  /** Paint on the team's wall: a shade lighter than the wall. */
  mural: string;
  /** The team's floor. */
  floor: string;
  /** The main button: the team's colour; for a silver team its dark, so that it does not look switched off. */
  btn: string;
  onBtn: string;
  /** The team's own dark: the race at night, the tower on it, lines on the tower. Never plain black. */
  night: string;
  night2: string;
  night3: string;
  /** The pit board and the plates its figures hang on. */
  board: string;
  plate: string;
  /** Tarmac under the team's lights. */
  asphalt: string;
  /** The number plate that hangs on the board, and the one button of a scene: the team's light colour with dark words. */
  tab: string;
  onTab: string;
  /** The strip the parts hang over and the way between the places. */
  nav: string;
  navDeep: string;
}
const TAB: Record<string, [string, string]> = {
  kestrel: ['#FFFFFF', '#0B244A'], vespera: ['#F3D29B', '#320E14'], rheinwerk: ['#E9ECEE', '#2E3033'], solaris: ['#FFE2A6', '#513909'], nordlys: ['#FFFFFF', '#0B3032'], montclair: ['#FFFFFF', '#162E43'],
  albion: ['#D7F05B', '#0C281E'], kitsune: ['#FFFFFF', '#491D0E'], erguvan: ['#F9DCEA', '#32162E'], prairie: ['#FFFFFF', '#12182F'], jaguare: ['#FFE58A', '#1F3318'],
};
/** The plate colour of a car that wears the player's own paint: its lightest colour, or a dark plate on a pale wall. */
const plateOf = (main: string, second: string, accent: string): [string, string] => {
  if (contrast(main, '#FFFFFF') < 1.7) return ['#1B2124', '#FFFFFF'];
  const tab = [second, accent].find((c) => contrast(c, '#14191B') > 9 && contrast(c, main) > 1.7) ?? '#FFFFFF';
  return [tab, blend(main, '#0B0B0D', 0.82)];
};
const make = (key: string | null, main: string, second: string, accent: string, on: string, [tab, onTab] = TAB[key ?? ''] ?? ['#FFFFFF', '#2A0F16']): TeamTheme => {
  const ink = readable(main, C.card, 5.6);
  const pale = contrast(main, C.sheet) < 3;
  // Only a colourless team turns its button over: silver on paper would look switched off. A bright one keeps its colour with dark words on it.
  const grey = pale && dull(main);
  const night = blend(main, '#101116', 0.84);
  const board = blend(main, '#0B0B0D', 0.62);
  return { key, main, on, onSoft: alpha(on, 0.82), second, onSecond: contrast(second, C.ink) > 4.5 ? C.ink : '#FFFFFF', accent, deep: blend(main, '#0B0B0D', 0.55), floor: blend(main, '#0B0B0D', pale ? 0.2 : 0.34), btn: grey ? on : main, onBtn: grey ? '#FFFFFF' : on, ink, tint: blend(C.card, main, 0.12), pale: pale ? on : blend(ink, '#FFFFFF', 0.66), mural: blend(main, '#FFFFFF', 0.2), night, night2: blend(night, '#FFFFFF', 0.06), night3: blend(night, '#FFFFFF', 0.17), board, plate: blend(board, '#FFFFFF', 0.08), asphalt: blend(main, '#232428', 0.84), tab, onTab, nav: blend(main, '#0C1012', 0.62), navDeep: blend(main, '#0C1012', 0.76) };
};
const BRAND = make(null, '#7E1226', '#F3D9C9', '#FFD23F', '#FFFFFF');
const cache = new Map<string, TeamTheme>();
/** The world in a team's colours; `look`: in the player's own paint, because garage, crew and car wear it too. */
export function themeOf(team: string | null, look?: Look | null): TeamTheme {
  if (!team) return BRAND;
  if (look) {
    const id = `${team}${look.primary}${look.secondary}${look.accent}`;
    const kept = cache.get(id);
    if (kept) return kept;
    const made = make(team, look.primary, look.secondary, look.accent, contrast(look.primary, '#FFFFFF') >= 3 ? '#FFFFFF' : C.ink, plateOf(look.primary, look.secondary, look.accent));
    cache.set(id, made);
    return made;
  }
  let t = cache.get(team);
  if (!t) {
    const i = teamInfo(team);
    t = make(team, i.primary, i.secondary, i.accent, i.on);
    cache.set(team, t);
  }
  return t;
}
/** A rival's colour as a line or a dot on this team's dark ground. */
export const onNight = (team: string, ground: string): string => readable(teamInfo(team).primary, ground, 3);
export const ThemeContext = createContext<TeamTheme>(BRAND);
export const useTheme = (): TeamTheme => useContext(ThemeContext);
