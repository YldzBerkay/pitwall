/** The league on the screen and everything a player does in it. */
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
  /** Sends one move. Shows why when the answer is no. */
  act: (cmd: Command) => Promise<boolean>;
  take: (body: LeagueBody) => void;
  clear: () => void;
}

export const useLeague = create<LeagueStore>()((set, get) => ({
  id: null, code: '', view: null, setup: 'uzak', dailyMoney: 0, busy: false, lost: null,
  load: async (id, quiet) => {
    if (get().id !== id) set({ id, view: null, lost: null });
    const r: Answer<LeagueBody> = await ask<LeagueBody>(`/league?id=${id}`);
    if (get().id !== id) return;
    if (r.ok) get().take(r.data);
    else if (!quiet || !get().view) set({ lost: r.text });
  },
  act: async (cmd) => {
    const { id, busy } = get();
    if (!id || busy) return false;
    set({ busy: true });
    const r = await post<LeagueBody>('/league/act', { id, cmd });
    set({ busy: false });
    if (r.ok) {
      get().take(r.data);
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
