import { AssignmentStatus } from './assignment-status.enum';

/** Statusi varstva, v katerih lahko varuh dodaja vnose v dnevnik oskrbe. */
export const CARE_LOG_OPEN_STATUSES: readonly AssignmentStatus[] = [
  AssignmentStatus.InProgress,
];

const CARE_LOG_TIME_ZONE = 'Europe/Ljubljana';

export function canAddCareLogEntry(status: AssignmentStatus): boolean {
  return CARE_LOG_OPEN_STATUSES.includes(status);
}

/** Koledarski dan (YYYY-MM-DD) v slovenskem časovnem pasu. */
function calendarDay(date: Date): string {
  return date.toLocaleDateString('sv-SE', { timeZone: CARE_LOG_TIME_ZONE });
}

/**
 * Ali je datum vnosa v prihodnosti. Primerjamo koledarska dneva po slovenskem
 * času, da vnos za »danes« ne pade zaradi zamika UTC okoli polnoči.
 */
export function isFutureDay(date: Date, now: Date): boolean {
  return calendarDay(date) > calendarDay(now);
}

/** Vnosi kronološko naraščajoče; enaki datumi ohranijo vrstni red dodajanja. */
export function sortCareLog<T extends { date: Date }>(entries: T[]): T[] {
  return [...entries].sort((a, b) => a.date.getTime() - b.date.getTime());
}
