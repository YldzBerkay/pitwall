/** The player's own character, half length, in the colours of the team on the screen. */
import { View } from 'react-native';
import { useLeague } from '@/store/league';
import { useSession } from '@/store/session';
import { Tap } from '@/ui/tap';
import { Person } from './portrait';
import { starterOf } from './avatar';

export function Me({ width, onPress }: { width: number; onPress?: () => void }) {
  const team = useLeague((s) => s.view?.me.key ?? null);
  const look = useSession((s) => s.home?.avatar ?? null);
  const pic = <Person id={starterOf(look)} team={team} width={width} />;
  return onPress ? <Tap accessibilityLabel="Karakterini değiştir" onPress={onPress}>{pic}</Tap> : <View>{pic}</View>;
}
