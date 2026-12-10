const integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

function trimmed(value: number, digits: number): string {
  return value.toFixed(digits).replace(/\.?0+$/, '');
}

/** "1.48 billion", "349 million", "57,000". */
export function formatPopulation(people: number): string {
  if (people >= 1e9) return `${trimmed(people / 1e9, 2)} billion`;
  if (people >= 1e6) return `${trimmed(people / 1e6, people >= 1e8 ? 0 : 1)} million`;
  return integer.format(Math.round(people));
}

/** "1.48B", "349M", "57K", "812". */
export function formatCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1e9) return `${trimmed(value / 1e9, 2)}B`;
  if (abs >= 1e6) return `${trimmed(value / 1e6, abs >= 1e8 ? 0 : 1)}M`;
  if (abs >= 1e4) return `${trimmed(value / 1e3, 0)}K`;
  return integer.format(Math.round(value));
}

/** "42%" from 0.42. */
export function formatPercent(fraction: number, digits = 0): string {
  return `${(fraction * 100).toFixed(digits)}%`;
}

export function formatInteger(value: number): string {
  return integer.format(Math.round(value));
}

const calendar = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

/** The calendar date `day` days after a YYYY-MM-DD start date: "Dec 9, 2031". */
export function formatGameDate(startDate: string, day: number): string {
  const [year = 2031, month = 1, date = 1] = startDate.split('-').map(Number);
  return calendar.format(new Date(Date.UTC(year, month - 1, date + day)));
}
