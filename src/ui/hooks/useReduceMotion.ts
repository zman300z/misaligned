import { useSettingsStore } from '../../store/settingsStore';

/**
 * The "Reduce motion" setting. It starts from the system preference on a first visit
 * and the player can change it either way in Settings.
 */
export function useReduceMotion(): boolean {
  return useSettingsStore((s) => s.reduceMotion);
}
