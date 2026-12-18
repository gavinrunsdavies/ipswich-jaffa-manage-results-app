import type { RaceRecord, RunnerRecord } from './models';

export type ApiRaceRecord = Omit<RaceRecord, 'isGrandPrixRace'> & { isGrandPrixRace?: unknown };

export function normalizeRace(race: ApiRaceRecord): RaceRecord {
  const value = race.isGrandPrixRace;
  const isGrandPrixRace = value === true || value === 1 ||
    (typeof value === 'string' && ['1', 'true'].includes(value.trim().toLowerCase()));
  return { ...race, isGrandPrixRace };
}

export function normalizeResultTime(
  value: string | undefined,
  measurementUnitTypeId: number | undefined,
  imported = false
): string | undefined {
  if (!value || measurementUnitTypeId !== 1) return value;
  if (!imported) return value.length === 5 ? `00:${value}` : value;

  const parts = value.split(':');
  if (parts.length === 1) return `00:00:${padTime(parts[0])}`;
  if (parts.length === 2) return `00:${padTime(parts[0])}:${padTime(parts[1])}`;
  if (parts.length === 3) return parts.map(padTime).join(':');
  return value;
}

export function findUniqueRunnerByName(
  name: string,
  runners: readonly Pick<RunnerRecord, 'id' | 'name'>[]
): Pick<RunnerRecord, 'id' | 'name'> | undefined {
  const normalizedName = normalizeName(name);
  if (!normalizedName) return undefined;

  const matches = runners.filter(runner => normalizeName(runner.name) === normalizedName);
  return matches.length === 1 ? matches[0] : undefined;
}

function padTime(part: string): string {
  return part.padStart(2, '0');
}

function normalizeName(name: string): string {
  return name.toLocaleLowerCase().replace(/\s+/g, ' ').trim();
}
