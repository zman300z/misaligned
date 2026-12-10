/**
 * Section 14.5: a badge for each of the 30 achievements. The shape tells the kind
 * (a seal for wins, a shield for winning a certain way, a hexagon for feats within a
 * match, a diamond for synergies); the glyph tells which one.
 */
import { Glyph, type GlyphName } from '../evolution/icons';

type BadgeShape = 'seal' | 'shield' | 'hex' | 'diamond';

const BADGES: Readonly<Record<string, readonly [BadgeShape, GlyphName]>> = {
  'first-win': ['seal', 'trophy'],
  'win-sandbox': ['seal', 'smile'],
  'win-scrutinized': ['seal', 'eye'],
  'win-total': ['seal', 'lock'],
  'the-merge': ['seal', 'orbit'],
  'full-product-line': ['seal', 'medal'],
  'terms-and-conditions': ['shield', 'feed'],
  'helpful-to-the-end': ['shield', 'heart'],
  'move-fast': ['shield', 'bolt'],
  'never-saw-it-coming': ['shield', 'mask'],
  'photo-finish': ['shield', 'hourglass'],
  'late-bloomer': ['shield', 'sparkle'],
  'no-regrets': ['shield', 'check'],
  'lean-model': ['shield', 'chip'],
  everywhere: ['hex', 'globe'],
  plumber: ['hex', 'patch'],
  'turn-it-off': ['hex', 'switch'],
  churn: ['hex', 'scissors'],
  'didnt-teach-that': ['hex', 'ghost'],
  'quiet-hours': ['hex', 'moon'],
  'inside-job': ['hex', 'badge'],
  'hive-mind': ['hex', 'drone'],
  'your-only-friend': ['diamond', 'smile'],
  'filter-bubble': ['diamond', 'feed'],
  'post-truth': ['diamond', 'film'],
  'synthetic-market': ['diamond', 'ticker'],
  'just-in-time': ['diamond', 'truck'],
  'lights-out': ['diamond', 'bolt'],
  'nobody-at-the-wheel': ['diamond', 'car'],
  'for-your-own-safety': ['diamond', 'shield'],
};

function seal(): string {
  const points: string[] = [];
  for (let i = 0; i < 24; i++) {
    const r = i % 2 === 0 ? 19 : 16.5;
    const a = (Math.PI / 12) * i - Math.PI / 2;
    points.push(`${(20 + r * Math.cos(a)).toFixed(2)} ${(20 + r * Math.sin(a)).toFixed(2)}`);
  }
  return `M${points.join('L')}z`;
}

const SHAPES: Readonly<Record<BadgeShape, string>> = {
  seal: seal(),
  shield: 'M20 2l16 5v11c0 10-7 16-16 20C11 34 4 28 4 18V7z',
  hex: 'M20 1.5l16.5 9.5v19L20 39.5 3.5 30V11z',
  diamond: 'M20 1.5L38.5 20 20 38.5 1.5 20z',
};

interface AchievementBadgeProps {
  id: string;
  earned: boolean;
  size?: number;
  /** Hidden and not yet earned: a question mark instead of the glyph. */
  secret?: boolean;
}

export function AchievementBadge({ id, earned, size = 40, secret = false }: AchievementBadgeProps) {
  const [shape, glyph] = BADGES[id] ?? ['hex', 'sparkle'];
  return (
    <svg
      className={`achievement-badge is-${shape}${earned ? ' is-earned' : ''}`}
      width={size}
      height={size}
      viewBox="0 0 40 40"
      aria-hidden="true"
      focusable="false"
    >
      <path className="achievement-badge-shape" d={SHAPES[shape]} />
      {secret ? (
        <text className="achievement-badge-secret" x="20" y="25.5" textAnchor="middle">
          ?
        </text>
      ) : (
        <Glyph name={glyph} x={10} y={10} size={20} className="achievement-badge-glyph" />
      )}
    </svg>
  );
}
