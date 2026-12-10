/**
 * A small Tracery-style grammar (Section 13.3): `#rule#` expands a rule, `{name}`
 * fills a value from the match. Choices can carry a weight and a condition on the
 * match, so the same paper reads differently in a quiet world and a dying one.
 */
import { pickWeighted } from './text';

export interface Choice<C> {
  readonly t: string;
  /** Relative weight; defaults to 1. */
  readonly w?: number;
  /** Only offered when this says so. */
  readonly when?: (ctx: C) => boolean;
}

export type Option<C> = string | Choice<C>;

export type Grammar<C> = Readonly<Record<string, readonly Option<C>[]>>;

const MAX_DEPTH = 8;

function asChoice<C>(option: Option<C>): Choice<C> {
  return typeof option === 'string' ? { t: option } : option;
}

/** The options of a list that fit the match right now. */
export function available<C>(options: readonly Option<C>[], ctx: C): Choice<C>[] {
  return options.map(asChoice).filter((c) => !c.when || c.when(ctx));
}

/** Picks one fitting option, or undefined when none fits. */
export function choose<C>(options: readonly Option<C>[], ctx: C, key: string): string | undefined {
  return pickWeighted(available(options, ctx), (c) => c.w ?? 1, key)?.t;
}

export interface Expander<C> {
  readonly grammar: Grammar<C>;
  readonly ctx: C;
  /** Values for `{name}`. Unknown names are left as they are, so a test can catch them. */
  readonly vars: Readonly<Record<string, string>>;
  readonly key: string;
}

/** Expands every `#rule#` and `{name}` in a text. */
export function expand<C>(text: string, ex: Expander<C>): string {
  let n = 0;
  const run = (source: string, depth: number): string => {
    const withRules =
      depth >= MAX_DEPTH
        ? source
        : source.replace(/#([a-zA-Z0-9_]+)#/g, (whole, name: string) => {
            const options = ex.grammar[name];
            if (!options) return whole;
            n++;
            const picked = choose(options, ex.ctx, `${ex.key}:${name}:${n}`) ?? '';
            return run(picked, depth + 1);
          });
    return withRules.replace(/\{([a-zA-Z]+)\}/g, (whole, name: string) => ex.vars[name] ?? whole);
  };
  return run(text, 0);
}
