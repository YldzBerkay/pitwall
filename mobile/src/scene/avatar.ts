/** Which ready portrait stands for the player's own character where the live one is not shown. */
import type { AvatarLook } from './look';

export const STARTERS = ['m1', 'm2', 'm3', 'm4', 'm5'] as const;
export const starterOf = (look: (AvatarLook & { id?: string }) | null): string => (look?.id && (STARTERS as readonly string[]).includes(look.id) ? look.id : 'm1');
