import { useRef, useState } from 'react';
import api, { errorMessage } from '../../api/client';
import { formatDay, formatTime } from '../../utils/format';

// Used by staff at the entrance. A QR scanner acting as a keyboard types the code
// into the box and presses Enter; the code can also be typed by hand.
export default function TicketCheckPage() {
  const [code, setCode] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!code.trim()) return;
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const { data } = await api.post('/bookings/verify', { ticketCode: code.trim() });
      setResult(data);
      setCode('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
      input.current?.focus();
    }
  }

  return (
    <div className="ticket-check">
      <form className="card admin-form" onSubmit={handleSubmit}>
        <h2>Check a ticket</h2>
        <label>
          Ticket code
          <input ref={input} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g. 6EE46F9D0F" autoFocus autoComplete="off" className="code-input" />
        </label>
        <button className="btn" type="submit" disabled={busy || !code.trim()}>{busy ? 'Checking...' : 'Check ticket'}</button>
        <p className="muted small">Each ticket can be used once. Scanning it again shows "Ticket already used".</p>
      </form>

      {error && <div className="verdict verdict-bad" role="alert"><strong>✕ {error}</strong></div>}
      {result && (
        <div className={`verdict ${result.valid ? 'verdict-good' : 'verdict-bad'}`} role="status">
          <strong>{result.valid ? '✓ Valid ticket: let them in' : `✕ ${result.reason}`}</strong>
          <dl className="details">
            <dt>Ticket</dt><dd><code>{result.ticketCode}</code></dd>
            <dt>Movie</dt><dd>{result.movie}</dd>
            <dt>When</dt><dd>{formatDay(result.startTime)}, {formatTime(result.startTime)}</dd>
            <dt>Hall</dt><dd>{result.hall}</dd>
            <dt>Seats</dt><dd>{result.seats.join(', ')}</dd>
          </dl>
        </div>
      )}
    </div>
  );
}
