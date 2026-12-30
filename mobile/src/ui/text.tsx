import { Text } from 'react-native';
import type { TextProps, TextStyle } from 'react-native';
import { C, F } from '@/theme';

/** Three widths of one family: wide for titles and big numbers, normal for reading, tight for tables. */
const V = {
  giant: { fontFamily: F.wide, fontSize: 44, lineHeight: 48, letterSpacing: -1.3 },
  hero: { fontFamily: F.wide, fontSize: 32, lineHeight: 36, letterSpacing: -0.8 },
  h1: { fontFamily: F.wide, fontSize: 25, lineHeight: 30, letterSpacing: -0.5 },
  h2: { fontFamily: F.wideBold, fontSize: 19, lineHeight: 24, letterSpacing: -0.2 },
  h3: { fontFamily: F.bold, fontSize: 16, lineHeight: 21 },
  body: { fontFamily: F.text, fontSize: 15, lineHeight: 21.5 },
  strong: { fontFamily: F.bold, fontSize: 15, lineHeight: 21 },
  small: { fontFamily: F.medium, fontSize: 13, lineHeight: 18 },
  tiny: { fontFamily: F.medium, fontSize: 12.5, lineHeight: 16 },
  row: { fontFamily: F.tightBold, fontSize: 16, lineHeight: 20 },
  cell: { fontFamily: F.tight, fontSize: 14.5, lineHeight: 19 },
  num: { fontFamily: F.wide, fontSize: 21, lineHeight: 26, letterSpacing: -0.4, fontVariant: ['tabular-nums'] },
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
  return <Text maxFontSizeMultiplier={1.25} {...rest} style={[V[v], { color: c }, center && { textAlign: 'center' }, right && { textAlign: 'right' }, (tab || v === 'cell' || v === 'row') && { fontVariant: ['tabular-nums'] }, style]} />;
}

/** Two lines of about the same length instead of one long line and a single word under it. */
export const EVEN = { lineBreakStrategyIOS: 'push-out', textBreakStrategy: 'balanced', dataSet: { denge: '1' } } as const;

/** The largest size at which a line of the wide black face still fits; the same on every platform. */
export const fit = (text: string, width: number, base: number): number => Math.min(base, Math.floor(width / (Math.max(1, text.length) * 0.735)));
