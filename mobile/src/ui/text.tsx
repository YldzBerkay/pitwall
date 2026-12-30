import { Platform, Text } from 'react-native';
import type { TextProps, TextStyle } from 'react-native';
import { C, F } from '@/theme';

/** The narrow heavy face speaks, the plain one explains. */
const V = {
  giant: { fontFamily: F.wide, fontSize: 52, lineHeight: 54 },
  hero: { fontFamily: F.wide, fontSize: 37, lineHeight: 40 },
  h1: { fontFamily: F.wide, fontSize: 30, lineHeight: 34 },
  h2: { fontFamily: F.wideBold, fontSize: 24, lineHeight: 28 },
  h3: { fontFamily: F.tightBold, fontSize: 19, lineHeight: 23 },
  body: { fontFamily: F.text, fontSize: 15, lineHeight: 21.5 },
  strong: { fontFamily: F.bold, fontSize: 15, lineHeight: 21 },
  small: { fontFamily: F.medium, fontSize: 13, lineHeight: 18 },
  tiny: { fontFamily: F.medium, fontSize: 12.5, lineHeight: 16 },
  row: { fontFamily: F.tightBold, fontSize: 18.5, lineHeight: 22 },
  cell: { fontFamily: F.tight, fontSize: 17, lineHeight: 21 },
  num: { fontFamily: F.wide, fontSize: 25, lineHeight: 29 },
} satisfies Record<string, TextStyle>;
export type Variant = keyof typeof V;

export interface TProps extends TextProps {
  v?: Variant;
  c?: string;
  center?: boolean;
  right?: boolean;
  tab?: boolean;
}
export function T({ v = 'body', c = C.ink, center, right, tab, style, ...rest }: TProps) {
  // A browser neither shrinks a line to fit nor enlarges text; the marks tell the measuring tool what a phone will do.
  const mark = Platform.OS === 'web' && __DEV__ && (rest.adjustsFontSizeToFit || rest.maxFontSizeMultiplier) ? { dataSet: { ...(rest as { dataSet?: object }).dataSet, ...(rest.adjustsFontSizeToFit ? { sigar: String(rest.minimumFontScale ?? 0.5) } : {}), ...(rest.maxFontSizeMultiplier ? { azami: String(rest.maxFontSizeMultiplier) } : {}) } } : null;
  return <Text maxFontSizeMultiplier={1.25} {...rest} {...mark} style={[V[v], { color: c }, center && { textAlign: 'center' }, right && { textAlign: 'right' }, (tab || v === 'cell' || v === 'row') && { fontVariant: ['tabular-nums'] }, style]} />;
}

/** Two lines of about the same length instead of one long line and a single word under it. */
export const EVEN = { lineBreakStrategyIOS: 'push-out', textBreakStrategy: 'balanced', dataSet: { denge: '1' } } as const;

/** The largest size at which a line of the wide black face still fits; the same on every platform. */
export const fit = (text: string, width: number, base: number): number => Math.min(base, Math.floor(width / (Math.max(1, text.length) * 0.47)));
