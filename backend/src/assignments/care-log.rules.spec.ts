import { describe, expect, it } from '@jest/globals';
import { AssignmentStatus } from './assignment-status.enum';
import {
  canAddCareLogEntry,
  isFutureDay,
  sortCareLog,
} from './care-log.rules';

// US-10, US-11: pravila dnevnika oskrbe
describe('Pravila dnevnika oskrbe', () => {
  it('vnos je dovoljen samo, ko je varstvo v teku, pri vseh drugih statusih ne', () => {
    const allowed = Object.values(AssignmentStatus).filter((status) =>
      canAddCareLogEntry(status),
    );
    expect(allowed).toEqual([AssignmentStatus.InProgress]);
  });

  it('današnji datum ni v prihodnosti tudi tik po polnoči po slovenskem času, jutrišnji je', () => {
    // 4. 12. 2026 ob 00:30 po slovenskem času je še 3. 12. po UTC
    const justAfterMidnight = new Date('2026-12-03T23:30:00Z');
    expect(isFutureDay(new Date('2026-12-04'), justAfterMidnight)).toBe(false);
    expect(isFutureDay(new Date('2026-12-05'), justAfterMidnight)).toBe(true);
  });

  it('vnosi so urejeni kronološko, enaki datumi ohranijo vrstni red dodajanja', () => {
    const entries = [
      { task: 'tretji', date: new Date('2026-12-03') },
      { task: 'prvi', date: new Date('2026-12-01') },
      { task: 'drugi A', date: new Date('2026-12-02') },
      { task: 'drugi B', date: new Date('2026-12-02') },
    ];
    expect(sortCareLog(entries).map((entry) => entry.task)).toEqual([
      'prvi',
      'drugi A',
      'drugi B',
      'tretji',
    ]);
  });
});
