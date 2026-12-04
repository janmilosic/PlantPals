import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import * as api from '../api/assignments';
import type { Assignment, CareLogEntry } from '../api/assignments';
import AssignmentDetailPage from './AssignmentDetailPage';

vi.mock('../api/assignments', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/assignments')>()),
  getAssignment: vi.fn(),
  getApplicants: vi.fn(),
  getCareLog: vi.fn(),
  addCareLogEntry: vi.fn(),
}));

const assignment: Assignment = {
  id: 'a1',
  city: 'Ljubljana',
  startDate: '2026-12-01T00:00:00.000Z',
  endDate: '2026-12-10T00:00:00.000Z',
  status: 'v_teku',
  plants: [{ id: 'p1', name: 'Fikus' }],
  plantsCount: 1,
  applicantsCount: 1,
  hasApplied: false,
  sitter: { id: 's1', displayName: 'Varuh' },
  owner: { id: 'o1', displayName: 'Lastnik' },
  returnConfirmedAt: null,
  createdAt: '2026-11-20T00:00:00.000Z',
};

const log: CareLogEntry[] = [
  { id: 'e1', date: '2026-12-02T00:00:00.000Z', task: 'Zalivanje', notes: 'Vse v redu', authorId: 's1' },
  { id: 'e2', date: '2026-12-03T00:00:00.000Z', task: 'Gnojenje', notes: '', authorId: 's1' },
];

describe('Lastnikova stran varstva', () => {
  it('lastnik ob odprtju strani vidi vnose dnevnika in nima obrazca za dodajanje', async () => {
    vi.mocked(api.getAssignment).mockResolvedValue(assignment);
    vi.mocked(api.getApplicants).mockResolvedValue([]);
    vi.mocked(api.getCareLog).mockResolvedValue(log);

    const { container } = render(
      <MemoryRouter initialEntries={['/requests/a1']}>
        <Routes>
          <Route path="/requests/:id" element={<AssignmentDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText(/Zalivanje/, { selector: 'li span' })).toBeTruthy();
    expect(screen.getByText(/Gnojenje/, { selector: 'li span' })).toBeTruthy();
    expect(api.getCareLog).toHaveBeenCalledWith('a1');
    expect(container.querySelector('form')).toBeNull();
    expect(screen.queryByText('Dodaj vnos')).toBeNull();
  });
});
