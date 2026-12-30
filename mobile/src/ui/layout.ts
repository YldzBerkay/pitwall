/**
 * How the screen is held. Upright, a page is one column: the painted head,
 * then the work. On its side it is two: the head becomes a wall on the left
 * and the work scrolls beside it, under the right thumb. Pages do not ask for
 * the window's size; they ask how wide their own column is.
 */
import { createContext, useContext } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** The way between the five places, when it stands on the left. */
export const RAIL = 60;

export interface Layout {
  wide: boolean;
  width: number;
  height: number;
  /** Safe distances; on its side the island and the round corners take them on both ends. */
  top: number;
  bottom: number;
  left: number;
  right: number;
  /** Room the rail takes on a tab page held sideways, the island's side included. */
  rail: number;
}
export function useLayout(): Layout {
  const { width, height } = useWindowDimensions();
  const { top, bottom, left, right } = useSafeAreaInsets();
  const wide = width > height && width >= 560;
  // The island leaves more room than the corners need: 12 points of it are given back.
  const [l, r] = wide ? [Math.max(0, left - 12), Math.max(0, right - 12)] : [left, right];
  return { wide, width, height, top, bottom, left: l, right: r, rail: wide ? l + RAIL : 0 };
}

/** The column a part of a page stands in. */
export const ColumnContext = createContext<{ side: 'head' | 'body' | null; width: number; /** the safe strip beside the column, left of a head and right of a body: painted sections run over it, words do not */ gutter?: number }>({ side: null, width: 0 });
/** The width a component may fill, padding not taken off. */
export function useColumn(): number {
  const { width } = useWindowDimensions();
  const c = useContext(ColumnContext);
  return c.width || width;
}

/** Edges of a painted section that runs over the safe strip beside its column while its words stay out of it. */
export function useBleed(edge: number): { paddingLeft: number; paddingRight: number; marginLeft: number; marginRight: number } {
  const { side, gutter = 0 } = useContext(ColumnContext);
  const [l, r] = side === 'head' ? [gutter, 0] : [0, gutter];
  return { paddingLeft: edge + l, paddingRight: edge + r, marginLeft: l ? -l : 0, marginRight: r ? -r : 0 };
}

/** Head and body of a page held sideways. `tab`: the rail stands on its left. */
export function columnsOf(l: Layout, tab: boolean, share = tab ? 0.46 : 0.38): { head: number; body: number } {
  const all = l.width - (tab ? l.rail : 0);
  const head = Math.round(Math.max(tab ? 262 : 268, Math.min(all * share, l.height * 1.25)) + (tab ? 0 : l.left));
  return { head, body: all - head };
}
/** The two columns as a screen itself sees them, before its page is drawn: usable widths, safe distances taken off. */
export function usePage(tab = false, share?: number): { wide: boolean; head: number; body: number; height: number } {
  const l = useLayout();
  if (!l.wide) return { wide: false, head: l.width, body: l.width, height: l.height };
  const c = columnsOf(l, tab, share);
  return { wide: true, head: c.head - (tab ? 0 : l.left), body: c.body - l.right, height: l.height };
}
