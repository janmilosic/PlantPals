import { describe, expect, it } from '@jest/globals';
import { AssignmentStatus } from './assignment-status.enum';
import { findTransition } from './assignment-transitions';

// US-09: dovoljeni prehodi statusov varstva in kdo jih sme izvesti
describe('Prehodi statusov varstva', () => {
  it('lastnik lahko sprejme zahtevo (iz zahtevano v sprejeto)', () => {
    const rule = findTransition(AssignmentStatus.Requested, AssignmentStatus.Accepted);
    expect(rule?.actor).toBe('owner');
  });

  it('varuh lahko začne varstvo (iz sprejeto v v teku)', () => {
    const rule = findTransition(AssignmentStatus.Accepted, AssignmentStatus.InProgress);
    expect(rule?.actor).toBe('sitter');
  });

  it('potrjenega varstva ni mogoče vrniti nazaj v status v teku', () => {
    const rule = findTransition(AssignmentStatus.Confirmed, AssignmentStatus.InProgress);
    expect(rule).toBeUndefined();
  });

  // US-14: preklic zahteve ali varstva
  it('lastnik lahko prekliče zahtevo v statusu zahtevano ali sprejeto', () => {
    for (const from of [AssignmentStatus.Requested, AssignmentStatus.Accepted]) {
      const rule = findTransition(from, AssignmentStatus.Cancelled);
      expect(rule?.actor).toBe('owner');
    }
  });

  it('varstva v teku, vrnjenega, potrjenega ali že preklicanega ni mogoče preklicati', () => {
    for (const from of [
      AssignmentStatus.InProgress,
      AssignmentStatus.Returned,
      AssignmentStatus.Confirmed,
      AssignmentStatus.Cancelled,
    ]) {
      expect(findTransition(from, AssignmentStatus.Cancelled)).toBeUndefined();
    }
  });
});