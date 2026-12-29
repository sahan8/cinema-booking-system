import { useState } from 'react';
import api, { errorMessage } from '../../api/client';
import ConfirmButton from '../../components/ConfirmButton';
import { ErrorMessage, Loading } from '../../components/Status';
import { useFetch } from '../../hooks/useFetch';
import { dayKey, formatPrice, formatTime } from '../../utils/format';

const OFFSET = '+05:30'; // cinema time
const EMPTY = { movieId: '', hallId: '', date: '', time: '', price: '' };

function ShowtimeBookings({ showtimeId }) {
  const { data, error } = useFetch(`/showtimes/${showtimeId}/bookings`);
  if (error) return <ErrorMessage message={error} />;
  if (!data) return <Loading />;
  if (data.bookings.length === 0) return <p className="muted small">No bookings yet.</p>;
  return (
    <table className="table table-inner">
      <thead><tr><th>Customer</th><th>Seats</th><th>Ticket</th><th>Status</th></tr></thead>
      <tbody>
        {data.bookings.map((b) => (
          <tr key={b._id}>
            <td>{b.user?.name} <span className="muted small">{b.user?.email}</span></td>
            <td>{b.seats.join(', ')}</td>
            <td><code>{b.ticketCode}</code></td>
            <td>{b.status === 'cancelled' ? 'Cancelled' : b.checkedInAt ? 'Checked in' : 'Confirmed'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function AdminShowtimesPage() {
  const [date, setDate] = useState(() => dayKey(new Date()));
  const showtimes = useFetch(`/showtimes?date=${date}`);
  const movies = useFetch('/movies');
  const halls = useFetch('/halls');
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  function startEdit(s) {
    setEditingId(s._id);
    setForm({ movieId: s.movie._id, hallId: s.hall._id, date: dayKey(s.startTime), time: formatTime(s.startTime), price: String(s.price) });
    setMessage({ type: '', text: '' });
  }

  function reset() {
    setEditingId(null);
    setForm({ ...EMPTY, date });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const body = { hallId: form.hallId, startTime: `${form.date}T${form.time}:00${OFFSET}`, price: Number(form.price) };
    setSaving(true);
    try {
      if (editingId) await api.put(`/showtimes/${editingId}`, body);
      else await api.post('/showtimes', { ...body, movieId: form.movieId });
      setMessage({ type: 'success', text: editingId ? 'Showtime updated' : 'Showtime added' });
      setDate(form.date);
      reset();
      showtimes.reload();
    } catch (err) {
      setMessage({ type: 'error', text: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  }

  async function cancelShowtime(s) {
    try {
      await api.patch(`/showtimes/${s._id}/cancel`);
      setMessage({ type: 'success', text: `${s.movie.title} at ${formatTime(s.startTime)} cancelled. Its bookings were cancelled too.` });
      showtimes.reload();
    } catch (err) {
      setMessage({ type: 'error', text: errorMessage(err) });
    }
  }

  return (
    <div className="admin-grid">
      <form className="card admin-form" onSubmit={handleSubmit}>
        <h2>{editingId ? 'Edit showtime' : 'Add a showtime'}</h2>
        <label>
          Movie
          <select value={form.movieId} onChange={update('movieId')} required disabled={Boolean(editingId)}>
            <option value="">Choose a movie</option>
            {movies.data?.movies.map((m) => <option key={m._id} value={m._id}>{m.title}</option>)}
          </select>
        </label>
        <label>
          Hall
          <select value={form.hallId} onChange={update('hallId')} required>
            <option value="">Choose a hall</option>
            {halls.data?.halls.map((h) => <option key={h._id} value={h._id}>{h.name}</option>)}
          </select>
        </label>
        <div className="row">
          <label>Date<input type="date" value={form.date} onChange={update('date')} required /></label>
          <label>Start time<input type="time" value={form.time} onChange={update('time')} required /></label>
        </div>
        <label>Price (LKR)<input type="number" min="0" step="50" value={form.price} onChange={update('price')} required /></label>
        <p className="muted small">The end time is worked out from the movie length plus 15 minutes for cleaning. Overlapping shows in the same hall are refused.</p>
        <div className="row">
          <button className="btn" type="submit" disabled={saving}>{saving ? 'Saving...' : editingId ? 'Save changes' : 'Add showtime'}</button>
          {editingId && <button className="btn btn-ghost" type="button" onClick={reset}>Cancel</button>}
        </div>
      </form>

      <div>
        <div className="row toolbar">
          <label className="inline">Showing <input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        </div>
        {message.text && <p className={message.type === 'error' ? 'alert' : 'success'} role="status">{message.text}</p>}
        {showtimes.error && <ErrorMessage message={showtimes.error} />}
        {!showtimes.data ? <Loading /> : showtimes.data.showtimes.length === 0 ? (
          <p className="muted">No showtimes on this day.</p>
        ) : (
          <table className="table">
            <thead><tr><th>Time</th><th>Movie</th><th>Hall</th><th>Price</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {showtimes.data.showtimes.map((s) => (
                <ShowtimeRow
                  key={s._id}
                  showtime={s}
                  open={openId === s._id}
                  editing={editingId === s._id}
                  onToggle={() => setOpenId(openId === s._id ? null : s._id)}
                  onEdit={() => startEdit(s)}
                  onCancel={() => cancelShowtime(s)}
                />
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function ShowtimeRow({ showtime: s, open, editing, onToggle, onEdit, onCancel }) {
  const started = new Date(s.startTime) <= new Date();
  return (
    <>
      <tr className={editing ? 'row-active' : ''}>
        <td><strong>{formatTime(s.startTime)}</strong></td>
        <td>{s.movie.title}</td>
        <td>{s.hall.name}</td>
        <td className="nowrap">{formatPrice(s.price)}</td>
        <td className="actions">
          <button type="button" className="btn btn-ghost btn-small" onClick={onToggle} aria-expanded={open}>Bookings</button>
          {!started && <button type="button" className="btn btn-ghost btn-small" onClick={onEdit}>Edit</button>}
          {!started && <ConfirmButton label="Cancel show" confirmLabel="Cancel it" onConfirm={onCancel} />}
        </td>
      </tr>
      {open && (
        <tr><td colSpan="5"><ShowtimeBookings showtimeId={s._id} /></td></tr>
      )}
    </>
  );
}
