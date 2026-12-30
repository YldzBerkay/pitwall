/** How the manager looks. The names are those of the character system; the wardrobe is chosen by the team. */
export interface AvatarLook {
  body: 'erkek' | 'kiz';
  skin: string;
  face: string;
  eyes: string;
  hair: string;
  hairColor: string;
  glasses: string | null;
  cap: boolean;
  headset: boolean;
}
export const FIRST_LOOK: AvatarLook = { body: 'erkek', skin: 'skin_04', face: 'keskin', eyes: 'kahve', hair: 'kut', hairColor: 'koyu_kahve', glasses: null, cap: false, headset: false };
