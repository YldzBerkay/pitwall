// Works out the moves beside the page, so that the picture never stops: in {id, body, bones, move, parts}, out {id, clip}
import { Rig } from './motion.js';
import { pack, play } from './act.js';

const rigs = {};
self.onmessage = ({ data }) => { const { id, body, bones, move, parts, contact } = data; try { const rig = (rigs[body] ||= new Rig(bones)); const t = performance.now(); const clip = pack(play(rig, move, parts, { contact })); clip.ms = performance.now() - t; self.postMessage({ id, clip }, [clip.q.buffer, clip.p.buffer]); } catch (e) { self.postMessage({ id, error: String(e && e.stack) }); } };
