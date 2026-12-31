/**
 * What the game sounds like. Short sounds answer what a player does, three
 * beds lie under the garage, the race and the rain. The phone's silent switch
 * is obeyed and the player's own music goes on. How loud each one is against
 * the others is baked into the files (tools/audio/sec.mjs).
 */
import { AppState, Platform } from 'react-native';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useSession } from '@/store/session';

const FILES = {
  tik: require('../../assets/sfx/tik.m4a'), olmaz: require('../../assets/sfx/olmaz.m4a'), para: require('../../assets/sfx/para.m4a'), imza: require('../../assets/sfx/imza.m4a'), boya: require('../../assets/sfx/boya.m4a'), levha: require('../../assets/sfx/levha.m4a'),
  basla: require('../../assets/sfx/basla.m4a'), takildi: require('../../assets/sfx/takildi.m4a'), bitti: require('../../assets/sfx/bitti.m4a'), motor: require('../../assets/sfx/motor.m4a'), motorkisa: require('../../assets/sfx/motorkisa.m4a'),
  tornavida1: require('../../assets/sfx/tornavida1.m4a'), tornavida2: require('../../assets/sfx/tornavida2.m4a'), tornavida3: require('../../assets/sfx/tornavida3.m4a'), anahtar: require('../../assets/sfx/anahtar.m4a'), sok1: require('../../assets/sfx/sok1.m4a'), sok2: require('../../assets/sfx/sok2.m4a'),
  gecis1: require('../../assets/sfx/gecis1.m4a'), gecis2: require('../../assets/sfx/gecis2.m4a'), gecis3: require('../../assets/sfx/gecis3.m4a'), gecis4: require('../../assets/sfx/gecis4.m4a'),
  isik: require('../../assets/sfx/isik.m4a'), kalkis: require('../../assets/sfx/kalkis.m4a'), pit: require('../../assets/sfx/pit.m4a'), uyari: require('../../assets/sfx/uyari.m4a'), bayrak: require('../../assets/sfx/bayrak.m4a'), kaza: require('../../assets/sfx/kaza.m4a'),
  telsizac: require('../../assets/sfx/telsizac.m4a'), telsizkapa: require('../../assets/sfx/telsizkapa.m4a'),
  miril1: require('../../assets/sfx/miril1.m4a'), miril2: require('../../assets/sfx/miril2.m4a'), miril3: require('../../assets/sfx/miril3.m4a'), miril4: require('../../assets/sfx/miril4.m4a'),
  mirilx1: require('../../assets/sfx/mirilx1.m4a'), mirilx2: require('../../assets/sfx/mirilx2.m4a'), mirilx3: require('../../assets/sfx/mirilx3.m4a'), mirilx4: require('../../assets/sfx/mirilx4.m4a'),
} satisfies Record<string, number>;
const BEDS = { garaj: require('../../assets/sfx/garaj.m4a'), yaris: require('../../assets/sfx/yaris.m4a'), yagmur: require('../../assets/sfx/yagmur.m4a') } satisfies Record<string, number>;
export type SfxName = keyof typeof FILES;
export type BedName = keyof typeof BEDS;

/** The same sound does not come twice within this time (ms). */
const REST: Partial<Record<SfxName, number>> = { tik: 60, sok1: 2500, sok2: 2500, uyari: 1500, para: 400, takildi: 300 };
const players: Partial<Record<SfxName, AudioPlayer>> = {};
const last: Partial<Record<SfxName, number>> = {};
let ready = false;
const on = () => useSession.getState().settings.sound;

function open() {
  if (ready) return;
  ready = true;
  void setAudioModeAsync({ playsInSilentMode: false, shouldRouteThroughEarpiece: false, interruptionMode: 'mixWithOthers' }).catch(() => undefined);
}

// ── the beds ───────────────────────────────────────────────────────────────

const beds: Partial<Record<BedName, { p: AudioPlayer; now: number; to: number }>> = {};
let fade: ReturnType<typeof setInterval> | null = null;
let away = false;
/** Somebody else's film is on: the game keeps quiet. */
let hushed = false;
/** Beds come and go slowly; one that is not wanted any more stops altogether. */
function mix() {
  let busy = false;
  for (const b of Object.values(beds)) {
    const to = away || hushed || !on() ? 0 : b.to;
    if (Math.abs(b.now - to) < 0.02) { if (to === 0 && b.now > 0) { b.now = 0; try { b.p.volume = 0; b.p.pause(); } catch { /* gone */ } } continue; }
    b.now += Math.sign(to - b.now) * 0.06;
    b.now = Math.max(0, Math.min(1, b.now));
    try { b.p.volume = b.now; if (to > 0 && !b.p.playing) b.p.play(); } catch { /* gone */ }
    busy = true;
  }
  if (!busy && fade) { clearInterval(fade); fade = null; }
}
const move = () => { if (!fade) fade = setInterval(mix, 60); };
if (Platform.OS !== 'web') AppState.addEventListener('change', (s) => { away = s !== 'active'; if (away) for (const b of Object.values(beds)) { b.now = 0; try { b.p.pause(); } catch { /* gone */ } } else move(); });
useSession.subscribe((s, was) => { if (s.settings.sound !== was.settings.sound) move(); });

export const sfx = {
  /** From its start. Safe to call at any time: a sound never gets in the way of the game. */
  play(name: SfxName) {
    if (!on() || away || hushed) return;
    const now = Date.now();
    if (now - (last[name] ?? 0) < (REST[name] ?? 90)) return;
    last[name] = now;
    open();
    try {
      const p = (players[name] ??= createAudioPlayer(FILES[name]));
      void p.seekTo(0);
      p.play();
    } catch { /* a phone without sound still plays the game */ }
  },
  /** One of several, never the same twice in a row. */
  one(...names: SfxName[]) {
    const recent = names.reduce((a, b) => ((last[a] ?? 0) > (last[b] ?? 0) ? a : b));
    const rest = names.filter((n) => n !== recent);
    this.play((rest.length ? rest : names)[Math.floor(Math.random() * Math.max(1, rest.length))]);
  },
  pass() { this.one('gecis1', 'gecis2', 'gecis3', 'gecis4'); },
  /** The radio opens, somebody mumbles, it closes. The words are on the screen. */
  radio(who: 'selin' | 'other' = 'selin') {
    if (!on() || away || Date.now() - (last.telsizac ?? 0) < 6000) return;
    this.play('telsizac');
    setTimeout(() => (who === 'selin' ? this.one('miril1', 'miril2', 'miril3', 'miril4') : this.one('mirilx1', 'mirilx2', 'mirilx3', 'mirilx4')), 330);
    setTimeout(() => this.play('telsizkapa'), 1380);
  },
  hush(on: boolean) { hushed = on; move(); },
  /** A bed under a screen: 0 takes it away. */
  bed(name: BedName, level: number) {
    if (Platform.OS === 'web') return;
    open();
    let b = beds[name];
    if (!b) {
      if (!level) return;
      try {
        const p = createAudioPlayer(BEDS[name]);
        p.loop = true;
        p.volume = 0;
        b = beds[name] = { p, now: 0, to: 0 };
      } catch { return; }
    }
    b.to = level;
    move();
  },
};
