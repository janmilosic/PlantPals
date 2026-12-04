import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import * as api from '../api/assignments';
import type { Assignment, CareLogEntry } from '../api/assignments';
import SitterAssignmentDetailPage from './SitterAssignmentDetailPage';

vi.mock('../api/assignments', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/assignments')>()),
  getAssignment: vi.fn(),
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
  hasApplied: true,
  sitter: { id: 's1', displayName: 'Varuh' },
  owner: { id: 'o1', displayName: 'Lastnik' },
  returnConfirmedAt: null,
  createdAt: '2026-11-20T00:00:00.000Z',
};

const newEntry: CareLogEntry = {
  id: 'e1',
  date: '2026-12-04T00:00:00.000Z',
  task: 'Zalivanje',
  notes: '',
  authorId: 's1',
};

describe('Varuhova stran varstva', () => {
  it('varuh med varstvom vidi obrazec in nov vnos se po oddaji takoj prikaže brez ponovnega nalaganja', async () => {
    vi.mocked(api.getAssignment).mockResolvedValue(assignment);
    vi.mocked(api.getCareLog).mockResolvedValue([]);
    vi.mocked(api.addCareLogEntry).mockResolvedValue([newEntry]);

    const { container } = render(
      <MemoryRouter initialEntries={['/care/a1']}>
        <Routes>
          <Route path="/care/:id" element={<SitterAssignmentDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Zaenkrat ni vnosov')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText('npr. zalivanje'), {
      target: { value: 'Zalivanje' },
    });
    fireEvent.submit(container.querySelector('form')!);

    expect(await screen.findByText(/Zalivanje/, { selector: 'li span' })).toBeTruthy();
    expect(screen.queryByText('Zaenkrat ni vnosov')).toBeNull();
    expect(api.addCareLogEntry).toHaveBeenCalledWith(
      'a1',
      expect.objectContaining({ task: 'Zalivanje' }),
    );
    expect(api.getCareLog).toHaveBeenCalledTimes(1);
  });
});
