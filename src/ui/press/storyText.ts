import { REGION_BY_ID } from '../../data/countries';

/** Story text with `[[region]]` links shown as plain region names. */
export function plainStory(text: string): string {
  return text.replace(/\[\[([a-z0-9-]+)\]\]/g, (_, id: string) => REGION_BY_ID[id]?.name ?? id);
}
