/** Our own pictures as data URLs, for the 3D page, which cannot read the app's files. */
import { Image, Platform } from 'react-native';
import { Asset } from 'expo-asset';
import { teamInfo } from '@pitwall/shared';
import { CAST } from './assets';

const cache = new Map<unknown, Promise<string | null>>();

async function read(source: unknown): Promise<string | null> {
  if (Platform.OS === 'web') {
    const uri = typeof source === 'number' ? Asset.fromModule(source).uri : (source as { uri?: string }).uri ?? Image.resolveAssetSource?.(source as number)?.uri;
    if (!uri) return null;
    const blob = await (await fetch(uri)).blob();
    return new Promise((done) => {
      const r = new FileReader();
      r.onload = () => done(r.result as string);
      r.onerror = () => done(null);
      r.readAsDataURL(blob);
    });
  }
  const a = await Asset.fromModule(source as number).downloadAsync();
  if (!a.localUri) return null;
  const { File } = await import('expo-file-system');
  return `data:image/webp;base64,${await new File(a.localUri).base64()}`;
}
const picture = (source: unknown): Promise<string | null> => {
  let p = cache.get(source);
  if (!p) {
    p = read(source).catch(() => null);
    cache.set(source, p);
  }
  return p;
};

export interface Figure { layers: { src: string; tint?: string }[]; h: number; flip?: boolean }
/** One person of the cast in the team's colours, or null when there is no such picture. */
export async function figureOf(id: string, team: string, h: number): Promise<Figure | null> {
  const p = CAST[id];
  if (!p) return null;
  const t = teamInfo(team);
  const rows: [unknown, string | undefined][] = [[p.a, t.primary], [p.b, t.secondary], [p.s, undefined], [p.base, undefined]];
  const layers = await Promise.all(rows.filter(([s]) => s).map(async ([s, tint]) => ({ src: await picture(s), tint })));
  return layers.some((l) => !l.src) ? null : { layers: layers as Figure['layers'], h };
}
