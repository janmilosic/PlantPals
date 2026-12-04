import { useState, type FormEvent } from 'react';
import { addCareLogEntry, todayIso, type CareLogEntry } from '../api/assignments';
import { getErrorMessages } from '../api/errors';

interface CareLogFormProps {
  assignmentId: string;
  onAdded: (entries: CareLogEntry[]) => void;
}

/** Obrazec, s katerim dodeljeni varuh doda vnos v dnevnik oskrbe. */
export default function CareLogForm({ assignmentId, onAdded }: CareLogFormProps) {
  const [date, setDate] = useState(todayIso());
  const [task, setTask] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setErrors([]);
    setMessage(null);
    try {
      const entries = await addCareLogEntry(assignmentId, { date, task, notes });
      onAdded(entries);
      setTask('');
      setNotes('');
      setMessage('Vnos je dodan.');
    } catch (err) {
      setErrors(getErrorMessages(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="card section">
      <h2>Nov vnos v dnevnik</h2>

      {message && <div className="alert alert-success">{message}</div>}
      {errors.length > 0 && (
        <div className="alert alert-error" role="alert">
          {errors.map((msg) => (
            <div key={msg}>{msg}</div>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <label className="field">
          <span>Datum *</span>
          <input
            type="date"
            required
            max={todayIso()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>

        <label className="field">
          <span>Opravilo *</span>
          <input
            type="text"
            required
            maxLength={100}
            value={task}
            placeholder="npr. zalivanje"
            onChange={(e) => setTask(e.target.value)}
          />
        </label>

        <label className="field">
          <span>Opombe</span>
          <textarea
            rows={3}
            maxLength={1000}
            value={notes}
            placeholder="npr. fikus je bil precej suh"
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>

        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting ? 'Shranjujem ...' : 'Dodaj vnos'}
        </button>
      </form>
    </section>
  );
}
