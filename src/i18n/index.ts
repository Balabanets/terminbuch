import type { Lang } from '../core/settings.ts';
import de, { type Dict } from './de.ts';
import en from './en.ts';
import uk from './uk.ts';

export type { Dict };
export const dict: Record<Lang, Dict> = { de, en, uk };
export const say = (d: Dict, code: string) => (d.error as Record<string, string>)[code] ?? d.error.unknown;
