/** What lies open on the desk: the main button, the hooks and the list of the day lead to the same sheets. */
import { create } from 'zustand';
import type { Step } from '@/lib/next';

export const useDesk = create<{ sheet: Step['open'] | null }>(() => ({ sheet: null }));
