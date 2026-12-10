import { describe, expect, it } from 'vitest';

import { formatCompact, formatPercent, formatPopulation } from '../src/ui/format';
import { connectivityLabel, regulationLabel, routeLabels } from '../src/ui/regionText';
import { REGION_BY_ID } from '../src/data/countries';

describe('number formatting', () => {
  it('formats populations in words', () => {
    expect(formatPopulation(1_480_000_000)).toBe('1.48 billion');
    expect(formatPopulation(349_000_000)).toBe('349 million');
    expect(formatPopulation(5_600_000)).toBe('5.6 million');
    expect(formatPopulation(57_000)).toBe('57,000');
  });

  it('formats compact numbers', () => {
    expect(formatCompact(8_200_000_000)).toBe('8.2B');
    expect(formatCompact(12_500_000)).toBe('12.5M');
    expect(formatCompact(57_000)).toBe('57K');
    expect(formatCompact(812)).toBe('812');
  });

  it('formats percents', () => {
    expect(formatPercent(0.42)).toBe('42%');
    expect(formatPercent(0.4256, 1)).toBe('42.6%');
  });
});

describe('region text', () => {
  it('bands regulation and connectivity', () => {
    expect(regulationLabel(0.9)).toBe('Draconian');
    expect(regulationLabel(0.2)).toBe('Relaxed');
    expect(connectivityLabel(0.95)).toBe('Always online');
    expect(connectivityLabel(0.05)).toBe('Mostly offline');
  });

  it('lists the ways into a region', () => {
    const greenland = REGION_BY_ID.greenland!;
    const routes = routeLabels(greenland);
    expect(routes.length).toBeGreaterThan(0);
    expect(routes.some((r) => r.includes('land'))).toBe(false);
    expect(routeLabels(REGION_BY_ID.germany!)[0]).toMatch(/land borders/);
  });
});
