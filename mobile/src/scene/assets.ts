/* Written by scripts/assets.mjs. Do not edit. */
import type { ImageSourcePropType } from 'react-native';

export const STAGE_PAGE: number = require('../../assets/stage/stage.html');
export const PLAYER_PAGE: number = 0;
export const CAR_STILL: Record<string, ImageSourcePropType> = {
  erguvan: require('../../assets/stage/cars/erguvan.webp'),
  rheinwerk: require('../../assets/stage/cars/rheinwerk.webp'),
  solaris: require('../../assets/stage/cars/solaris.webp'),
};
/** From above, nose to the right. */
export const CAR_TOP: Record<string, ImageSourcePropType> = {
  albion: require('../../assets/stage/cars/albion_top.webp'),
  erguvan: require('../../assets/stage/cars/erguvan_top.webp'),
  jaguare: require('../../assets/stage/cars/jaguare_top.webp'),
  kestrel: require('../../assets/stage/cars/kestrel_top.webp'),
  kitsune: require('../../assets/stage/cars/kitsune_top.webp'),
  montclair: require('../../assets/stage/cars/montclair_top.webp'),
  nordlys: require('../../assets/stage/cars/nordlys_top.webp'),
  prairie: require('../../assets/stage/cars/prairie_top.webp'),
  rheinwerk: require('../../assets/stage/cars/rheinwerk_top.webp'),
  solaris: require('../../assets/stage/cars/solaris_top.webp'),
  vespera: require('../../assets/stage/cars/vespera_top.webp'),
};
export const PART_STILL: Record<string, ImageSourcePropType> = {

};
export const GARAGE_STILL: Record<number, ImageSourcePropType> = {

};
/** base: not team-coloured. a, b: masks to tint with the first and second colour. s: folds and light of the cloth. */
export interface Layers { base: ImageSourcePropType; a?: ImageSourcePropType; b?: ImageSourcePropType; s?: ImageSourcePropType }
export const CAST: Record<string, Layers> = {

};
/** Where the head is on the portrait: x, y, width, height as shares of the picture. */
export const HEAD: Record<string, [number, number, number, number]> = {};
