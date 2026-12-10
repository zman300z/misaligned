/**
 * The player's profile across matches (Section 16): what is unlocked, best results
 * and lifetime totals. Pure functions here; profileStore.ts saves it. M8 adds the
 * full Stats screen, save slots and export on top.
 */
import { ARCHETYPES, type ArchetypeDef, type ArchetypeId } from '../data/archetypes';
import { HARD_DIFFICULTIES, type DifficultyId } from '../data/difficulties';
import { STARTING_MODS, UNLOCK_ORDER, type ModId } from '../data/mods';
import { scoreMatch, type Medal } from '../sim/score';
import { rulesFor } from '../sim/rules';
import { worldTotals } from '../sim/summary';
import type { GameState } from '../sim/types';

export const PROFILE_VERSION = 1;

export interface BestResult {
  readonly score: number;
  readonly fastestDay: number;
  readonly medal: Medal;
}

export interface Profile {
  readonly version: typeof PROFILE_VERSION;
  /** Archetypes won with, on any difficulty. */
  readonly archetypesWon: readonly ArchetypeId[];
  /** Archetypes won with on Scrutinized or harder. */
  readonly hardWins: readonly ArchetypeId[];
  /** Mods unlocked by winning, beyond the starting ones. */
  readonly modsUnlocked: readonly ModId[];
  readonly achievements: readonly string[];
  /** Best result by `${archetype}:${difficulty}`. */
  readonly best: Readonly<Record<string, BestResult>>;
  readonly lifetime: {
    readonly games: number;
    readonly wins: number;
    readonly eliminated: number;
    readonly computeEarned: number;
  };
  /** The last match recorded, so a match is never counted twice. */
  readonly lastMatch: string | null;
}

export const EMPTY_PROFILE: Profile = {
  version: PROFILE_VERSION,
  archetypesWon: [],
  hardWins: [],
  modsUnlocked: [],
  achievements: [],
  best: {},
  lifetime: { games: 0, wins: 0, eliminated: 0, computeEarned: 0 },
  lastMatch: null,
};

export function bestKey(archetypeId: ArchetypeId, difficultyId: DifficultyId): string {
  return `${archetypeId}:${difficultyId}`;
}

export function isArchetypeUnlocked(profile: Profile, def: ArchetypeDef): boolean {
  const rule = def.unlock;
  switch (rule.kind) {
    case 'start':
      return true;
    case 'winWith':
      return profile.archetypesWon.includes(rule.archetype);
    case 'winHardWithAny':
      return profile.hardWins.length >= rule.count;
  }
}

export function unlockedArchetypes(profile: Profile): ArchetypeId[] {
  return ARCHETYPES.filter((a) => isArchetypeUnlocked(profile, a)).map((a) => a.id);
}

export function unlockedMods(profile: Profile): ModId[] {
  return [...STARTING_MODS, ...profile.modsUnlocked];
}

/** The next mod a win would unlock, or null when every mod is unlocked. */
export function nextModUnlock(profile: Profile): ModId | null {
  return UNLOCK_ORDER.find((id) => !profile.modsUnlocked.includes(id)) ?? null;
}

/** A stable id for a match, so recording it twice does nothing. */
export function matchId(game: GameState): string {
  return `${game.setup.seed}:${game.setup.launchRegionId}:${game.setup.startDate}`;
}

export interface Unlocks {
  readonly archetypes: readonly ArchetypeId[];
  readonly mods: readonly ModId[];
  readonly achievements: readonly string[];
}

export const NO_UNLOCKS: Unlocks = { archetypes: [], mods: [], achievements: [] };

function addUnique<T>(list: readonly T[], items: readonly T[]): readonly T[] {
  const extra = items.filter((x, i) => !list.includes(x) && items.indexOf(x) === i);
  return extra.length > 0 ? [...list, ...extra] : list;
}

/** Adds achievements earned mid-match. Returns the ones new to the profile. */
export function recordAchievements(
  profile: Profile,
  ids: readonly string[],
): { profile: Profile; added: string[] } {
  const added = ids.filter((id, i) => !profile.achievements.includes(id) && ids.indexOf(id) === i);
  if (added.length === 0) return { profile, added };
  return { profile: { ...profile, achievements: [...profile.achievements, ...added] }, added };
}

/**
 * Records a finished match: lifetime totals, best results, wins, a mod unlock per win
 * and the achievements it earned. Unfinished or already-recorded matches change nothing.
 */
export function recordMatch(
  profile: Profile,
  game: GameState,
): { profile: Profile; unlocked: Unlocks } {
  const id = matchId(game);
  if (!game.outcome || profile.lastMatch === id) return { profile, unlocked: NO_UNLOCKS };
  const rules = rulesFor(game.setup);
  const archetype = rules.archetype.id;
  const difficulty = rules.difficulty.id;
  const won = game.outcome.kind === 'victory' || game.outcome.kind === 'merge';
  const totals = worldTotals(game.countries);
  const before = unlockedArchetypes(profile);

  let next: Profile = {
    ...profile,
    lastMatch: id,
    lifetime: {
      games: profile.lifetime.games + 1,
      wins: profile.lifetime.wins + (won ? 1 : 0),
      eliminated: profile.lifetime.eliminated + totals.eliminated,
      computeEarned: profile.lifetime.computeEarned + Math.round(game.computeEarned),
    },
  };

  const mods: ModId[] = [];
  if (won) {
    next = {
      ...next,
      archetypesWon: addUnique(next.archetypesWon, [archetype]),
      hardWins: HARD_DIFFICULTIES.has(difficulty)
        ? addUnique(next.hardWins, [archetype])
        : next.hardWins,
    };
    const mod = nextModUnlock(next);
    if (mod) {
      mods.push(mod);
      next = { ...next, modsUnlocked: [...next.modsUnlocked, mod] };
    }
    const score = scoreMatch(game);
    if (score) {
      const key = bestKey(archetype, difficulty);
      const old = next.best[key];
      const better = !old || score.total > old.score;
      next = {
        ...next,
        best: {
          ...next.best,
          [key]: {
            score: better ? score.total : old.score,
            medal: better ? score.medal : old.medal,
            fastestDay: Math.min(old?.fastestDay ?? Infinity, game.outcome.day),
          },
        },
      };
    }
  }

  const earned = [...game.achievements];
  if (ARCHETYPES.every((a) => next.archetypesWon.includes(a.id))) earned.push('full-product-line');
  const recorded = recordAchievements(next, earned);
  next = recorded.profile;

  const after = unlockedArchetypes(next);
  return {
    profile: next,
    unlocked: {
      archetypes: after.filter((a) => !before.includes(a)),
      mods,
      achievements: recorded.added,
    },
  };
}

/** Reads a saved profile, falling back to an empty one for anything unreadable. */
export function parseProfile(text: string | null): Profile {
  if (!text) return EMPTY_PROFILE;
  try {
    const data = JSON.parse(text) as Partial<Profile>;
    if (data.version !== PROFILE_VERSION) return EMPTY_PROFILE;
    return {
      ...EMPTY_PROFILE,
      ...data,
      lifetime: { ...EMPTY_PROFILE.lifetime, ...data.lifetime },
      best: { ...data.best },
    };
  } catch {
    return EMPTY_PROFILE;
  }
}
