import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as api from '../api/assignments';
import type { Assignment, CareLogEntry } from '../api/assignments';
import AssignmentDetailPage from './AssignmentDetailPage';

vi.mock('../api/assignments', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/assignments')>()),
  getAssignment: vi.fn(),
  getApplicants: vi.fn(),
  getCareLog: vi.fn(),
  addCareLogEntry: vi.fn(),
  cancelAssignment: vi.fn(),
}));

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/requests/a1']}>
      <Routes>
        <Route path="/requests/:id" element={<AssignmentDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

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
  // Vitest teče brez globals, zato Testing Library strani med testi ne počisti sama.
  afterEach(cleanup);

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

  it('lastnik po potrditvi prekliče zahtevo, stran takoj pokaže status preklicano in gumba za preklic ni več', async () => {
    vi.mocked(api.getAssignment).mockResolvedValue({ ...assignment, status: 'zahtevano', sitter: null });
    vi.mocked(api.getApplicants).mockResolvedValue([]);
    vi.mocked(api.getCareLog).mockResolvedValue([]);
    vi.mocked(api.cancelAssignment).mockResolvedValue({
      ...assignment,
      status: 'preklicano',
      sitter: null,
    });
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValueOnce(false);

    renderPage();
    const button = await screen.findByRole('button', { name: /Prekliči varstvo/ });

    fireEvent.click(button);
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(api.cancelAssignment).not.toHaveBeenCalled();

    confirmSpy.mockReturnValueOnce(true);
    fireEvent.click(button);

    expect(await screen.findByText('Varstvo je preklicano')).toBeTruthy();
    expect(screen.queryByText('Varstvo je preklicano.')).toBeNull();
    expect(api.cancelAssignment).toHaveBeenCalledWith('a1');
    expect(screen.getByText('Preklicano', { selector: '.status-badge' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Prekliči varstvo/ })).toBeNull();
    confirmSpy.mockRestore();
  });

  it('gumba za preklic ni, ko je varstvo v teku, vrnjeno, potrjeno ali preklicano', async () => {
    vi.mocked(api.getApplicants).mockResolvedValue([]);
    vi.mocked(api.getCareLog).mockResolvedValue([]);

    for (const status of ['v_teku', 'vrnjeno', 'potrjeno', 'preklicano'] as const) {
      vi.mocked(api.getAssignment).mockResolvedValue({ ...assignment, status });
      const { unmount } = renderPage();

      expect(await screen.findByText('Zahteva za varstvo')).toBeTruthy();
      expect(screen.queryByRole('button', { name: /Prekliči varstvo/ })).toBeNull();
      unmount();
    }
  });
});
