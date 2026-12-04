import { NotebookPen } from 'lucide-react';
import { formatDate, type CareLogEntry } from '../api/assignments';

/** Dnevnik oskrbe, samo za branje. Vnosi so že urejeni kronološko (API). */
export default function CareLog({ entries }: { entries: CareLogEntry[] }) {
  return (
    <section className="card section">
      <h2 className="with-icon">
        <NotebookPen size={20} strokeWidth={1.75} aria-hidden />
        Dnevnik oskrbe
      </h2>

      {entries.length === 0 ? (
        <p className="muted">Zaenkrat ni vnosov</p>
      ) : (
        <ol className="window-list care-log">
          {entries.map((entry) => (
            <li key={entry.id}>
              <span>
                <strong>{formatDate(entry.date)}</strong> · {entry.task}
                {entry.notes && <span className="muted"> · {entry.notes}</span>}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
