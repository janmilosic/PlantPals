import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { CareLogEntry } from '../api/assignments';
import CareLog from './CareLog';

const entries: CareLogEntry[] = [
  { id: '1', date: '2026-12-01T00:00:00.000Z', task: 'Zalivanje', notes: 'Fikus je bil suh', authorId: 'v' },
  { id: '2', date: '2026-12-03T00:00:00.000Z', task: 'Gnojenje', notes: '', authorId: 'v' },
];

describe('Dnevnik oskrbe', () => {
  it('prikaže datum, opravilo in opombe vseh vnosov v podanem vrstnem redu, brez gumbov za urejanje ali brisanje', () => {
    const { container } = render(<CareLog entries={entries} />);

    const items = container.querySelectorAll('li');
    expect(items).toHaveLength(2);
    expect(items[0].textContent).toContain('1. 12. 2026');
    expect(items[0].textContent).toContain('Zalivanje');
    expect(items[0].textContent).toContain('Fikus je bil suh');
    expect(items[1].textContent).toContain('Gnojenje');
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('prazen dnevnik prikaže »Zaenkrat ni vnosov«', () => {
    render(<CareLog entries={[]} />);
    expect(screen.getByText('Zaenkrat ni vnosov')).toBeTruthy();
  });
});
