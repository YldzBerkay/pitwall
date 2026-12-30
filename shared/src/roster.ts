/** Fills a league with people: drivers with skills that suit a team, staff, and a market. */
import type { Driver, SkillKey, Staff, StaffRole } from './types';
import { ROLES, SKILLS } from './types';
import { DRIVER_POOL, STAFF_POOL } from './people';
import type { Person } from './people';
import { between, clamp, gauss, pick } from './rng';
import type { Rand } from './rng';
import { SKILL_WEIGHT, driverWage, overall, staffWage } from './economy';

/** A driver whose overall is `target`, with a profile of its own. */
export function makeDriver(r: Rand, who: Person, target: number, no: number, since: number, id: string, age = who.age): Driver {
  const skills = {} as Record<SkillKey, number>;
  for (const k of SKILLS) skills[k] = clamp(Math.round(target + gauss(r) * (k === 'pace' ? 2.2 : k === 'wet' || k === 'start' ? 6.5 : 4.5)), 40, 99);
  // Shift everything so that the overall lands where it was asked to.
  for (let i = 0; i < 12; i++) {
    const off = target - overall({ skills });
    if (Math.abs(off) < 1) break;
    for (const k of SKILLS) if (SKILL_WEIGHT[k] > 0.1 || i > 6) skills[k] = clamp(skills[k] + Math.sign(off), 40, 99);
  }
  const o = overall({ skills });
  const room = age <= 20 ? between(r, 9, 22) : age <= 23 ? between(r, 6, 16) : age <= 27 ? between(r, 2, 9) : age <= 31 ? between(r, 0, 4) : between(r, 0, 1.5);
  const d: Driver = {
    id, kind: 'driver', name: who.name, nat: who.nat, face: who.face, no, age, skills, potential: clamp(Math.round(o + room), o, 99), form: Math.round(between(r, 40, 62)), energy: 100,
    wage: 0, growth: {}, injured: 0, since, stats: { races: 0, wins: 0, podiums: 0, poles: 0, points: 0, dnf: 0 },
  };
  d.wage = driverWage(d);
  return d;
}

export function makeStaff(r: Rand, who: Person, role: StaffRole, skill: number, since: number, id: string): Staff {
  const s: Staff = { id, kind: 'staff', role, name: who.name, nat: who.nat, face: who.face, age: who.age, skill: clamp(Math.round(skill), 20, 97), wage: 0, since };
  s.wage = staffWage(s);
  return s;
}

export function shuffled<T>(r: Rand, list: readonly T[]): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A person nobody in the league has the face of. */
export const freeFace = (r: Rand, pool: readonly Person[], used: ReadonlySet<string>): Person => {
  const left = pool.filter((p) => !used.has(p.face));
  return pick(r, left.length ? left : pool);
};
export const freeNumber = (r: Rand, used: ReadonlySet<number>): number => {
  for (let i = 0; i < 400; i++) {
    const n = 2 + Math.floor(r() * 97);
    if (!used.has(n)) return n;
  }
  return 99;
};
export const anyRole = (r: Rand): StaffRole => pick(r, ROLES);
export { DRIVER_POOL, STAFF_POOL };
