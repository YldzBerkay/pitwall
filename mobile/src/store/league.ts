/** The league on the screen and everything a player does in it. */
import { sfx } from '@/lib/sfx';
import type { SfxName } from '@/lib/sfx';
import type { Command, LeagueView } from '@pitwall/shared';
import { create } from 'zustand';
import { get as ask, post } from '@/api/client';
import type { Answer } from '@/api/client';
import type { LeagueBody, SetupWord } from '@/api/types';
import { say } from '@/ui/toast';
import { planNotices } from '@/lib/notices';
import { useSession } from './session';

interface LeagueStore {
  id: string | null;
  code: string;
  view: LeagueView | null;
  setup: SetupWord;
  dailyMoney: number;
  /** A command is on its way: buttons wait. */
  busy: boolean;
  lost: string | null;
  load: (id: string, quiet?: boolean) => Promise<void>;
  /** Walks over to another garage of one's own. The old one stays on the screen until the new one is there. */
  enter: (id: string) => Promise<boolean>;
  /** Sends one move. Shows why when the answer is no. */
  act: (cmd: Command) => Promise<boolean>;
  take: (body: LeagueBody) => void;
  clear: () => void;
}

/** What a move sounds like once the server has taken it. */
const HEARD: Partial<Record<Command['do'], SfxName>> = {
  part: 'basla', queue: 'basla', future: 'basla', build: 'basla', crew: 'sok1', repair: 'sok2', engine: 'motor', test: 'motorkisa', practice: 'motorkisa', paint: 'boya', buy: 'para', quickSale: 'para', sign: 'imza', bidAnswer: 'imza', stay: 'imza', say: 'telsizac', bid: 'telsizac',
};

export const useLeague = create<LeagueStore>()((set, get) => ({
  id: null, code: '', view: null, setup: 'uzak', dailyMoney: 0, busy: false, lost: null,
  load: async (id, quiet) => {
    if (get().id !== id) set({ id, view: null, lost: null });
    const r: Answer<LeagueBody> = await ask<LeagueBody>(`/league?id=${id}`);
    if (get().id !== id) return;
    if (r.ok) get().take(r.data);
    else if (!quiet || !get().view) set({ lost: r.text });
  },
  enter: async (id) => {
    if (get().id !== id || !get().view) {
      const r = await ask<LeagueBody>(`/league?id=${id}`);
      if (!r.ok) {
        say(r.text, 'bad');
        return false;
      }
      set({ id });
      get().take(r.data);
    }
    useSession.getState().open(id);
    return true;
  },
  act: async (cmd) => {
    const { id, busy } = get();
    if (!id || busy) return false;
    set({ busy: true });
    const r = await post<LeagueBody>('/league/act', { id, cmd });
    set({ busy: false });
    if (r.ok) {
      get().take(r.data);
      const sound = HEARD[cmd.do];
      if (sound) sfx.play(sound);
      return true;
    }
    say(r.text, 'bad');
    if (r.status === 404) void get().load(id, true);
    return false;
  },
  take: (body) => {
    if (body.view.id !== get().id) return;
    set({ view: body.view, code: body.code, setup: body.setup, dailyMoney: body.dailyMoney, lost: null });
    useSession.setState({ drift: body.view.now - Date.now() });
    if (body.jeton !== undefined) useSession.getState().setJeton(body.jeton);
    void planNotices(body.view);
  },
  clear: () => set({ id: null, view: null, lost: null }),
}));
/** Inside a league screen the view is always there. */
export const useView = (): LeagueView => {
  const view = useLeague((s) => s.view);
  if (!view) throw new Error('no league on the screen');
  return view;
};
