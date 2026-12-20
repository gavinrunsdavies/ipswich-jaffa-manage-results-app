import { describe, expect, it } from 'vitest';
import { findUniqueRunnerByName, normalizeRace, normalizeResultTime } from './results-utils';

describe('normalizeResultTime', () => {
  it.each([
    ['7', '00:00:07'],
    ['1:2', '00:01:02'],
    ['1:2:3', '01:02:03']
  ])('pads imported time %s as %s', (value, expected) => {
    expect(normalizeResultTime(value, 1, true)).toBe(expected);
  });

  it('pads a manually entered mm:ss time', () => {
    expect(normalizeResultTime('12:34', 1)).toBe('00:12:34');
  });

  it('leaves values unchanged for non-time measurements', () => {
    expect(normalizeResultTime('12:34', 2, true)).toBe('12:34');
  });

  it('preserves imported values with an unsupported number of time parts', () => {
    expect(normalizeResultTime('1:2:3:4', 1, true)).toBe('1:2:3:4');
  });
});

describe('findUniqueRunnerByName', () => {
  const runners = [
    { id: 1, name: 'John Smith' },
    { id: 2, name: 'Jane Doe' }
  ];

  it('matches case and whitespace normalized names', () => {
    expect(findUniqueRunnerByName('  JOHN   SMITH ', runners)?.id).toBe(1);
  });

  it('returns no match for an unknown or ambiguous name', () => {
    expect(findUniqueRunnerByName('Unknown Runner', runners)).toBeUndefined();
    expect(findUniqueRunnerByName('John Smith', [...runners, { id: 3, name: 'john  smith' }])).toBeUndefined();
  });
});

describe('normalizeRace', () => {
  const race = { id: 1, eventId: 2, date: '2026-01-01', description: 'Race', count: 0 };

  it.each([
    [true, true],
    [1, true],
    ['true', true],
    [' 1 ', true],
    [false, false],
    [0, false],
    ['false', false]
  ])('normalizes Grand Prix flag %s to %s', (value, expected) => {
    expect(normalizeRace({ ...race, isGrandPrixRace: value }).isGrandPrixRace).toBe(expected);
  });
});
