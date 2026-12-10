import { create } from 'zustand';

export type ToastKind = 'achievement' | 'synergy' | 'event' | 'hive' | 'warning' | 'advisory';

export interface Toast {
  readonly id: number;
  readonly kind: ToastKind;
  readonly title: string;
  readonly body?: string;
  /** HALCYON's own words, in the internal-channel style. */
  readonly line?: string;
}

/** The most toasts shown at once; older ones leave first. */
export const MAX_TOASTS = 4;

export interface ToastStore {
  toasts: readonly Toast[];
  push: (toast: Omit<Toast, 'id'>) => void;
  dismiss: (id: number) => void;
  clear: () => void;
}

let nextId = 1;

export const useToastStore = create<ToastStore>()((set) => ({
  toasts: [],
  push: (toast) =>
    set((s) => ({ toasts: [...s.toasts, { ...toast, id: nextId++ }].slice(-MAX_TOASTS) })),
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  clear: () => set({ toasts: [] }),
}));
