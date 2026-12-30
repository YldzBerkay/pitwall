/** A part on its own, as a picture: in the team's colours, or bare when the car wears the player's own paint, for it is painted last. */
import type { ImageSourcePropType } from 'react-native';
import { phaseOf } from '@pitwall/shared';
import type { LeagueView, PartKey } from '@pitwall/shared';
import { PART_STILL, TEAM_PART } from './assets';

export const partStill = (me: Pick<LeagueView['me'], 'key' | 'look' | 'car'>, part: PartKey): ImageSourcePropType | undefined => (me.look ? PART_STILL[`${part}_${phaseOf(me.car[part].level)}`] : TEAM_PART[`${part}_${me.key}`]);
