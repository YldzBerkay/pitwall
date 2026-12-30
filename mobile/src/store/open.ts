/** The leagues with a free seat. Asked for while one is still in the garage, so that the lobby has something to say the moment it opens. */
import type { OpenLeague } from '@pitwall/shared';
import { create } from 'zustand';
import { get as ask } from '@/api/client';
import type { Peek } from '@/api/types';

interface OpenStore { list: OpenLeague[] | null; /** the league one has been called into with a code */ guest: Peek | null; /** why the last answer did not come */ trouble: string | null; load: () => Promise<void> }
export const useOpen = create<OpenStore>()((set) => ({
  list: null, guest: null, trouble: null,
  load: async () => {
    const r = await ask<{ leagues: OpenLeague[] }>(`/league/open?utcOffset=${-new Date().getTimezoneOffset()}`);
    set(r.ok ? { list: r.data.leagues, trouble: null } : { trouble: r.text });
  },
}));
