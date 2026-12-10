import { useEffect } from 'react';

import { SUBLIMINAL, type SubliminalKey } from '../../data/eerieText';
import { useEerieStore } from '../../store/eerieStore';

/**
 * Text that can glitch. Returns the normal text, or for one to three frames the wrong
 * one. Pass `wrong` to override the default replacement.
 */
export function useSubliminal(key: SubliminalKey, text: string, wrong?: string): string {
  const mount = useEerieStore((s) => s.mount);
  const unmount = useEerieStore((s) => s.unmount);
  const active = useEerieStore((s) => s.glitch === key);
  useEffect(() => {
    mount(key);
    return () => unmount(key);
  }, [key, mount, unmount]);
  return active ? (wrong ?? SUBLIMINAL[key]) : text;
}
