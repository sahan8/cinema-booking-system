import { useState } from 'react';
import api, { errorMessage } from '../../api/client';
import ConfirmButton from '../../components/ConfirmButton';
import { ErrorMessage, Loading } from '../../components/Status';
import { useFetch } from '../../hooks/useFetch';

const EMPTY = { name: '', rows: '', seatsPerRow: '', blockedSeats: '' };

export default function AdminHallsPage() {
  const { data, error, reload } = useFetch('/halls');
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  function startEdit(hall) {
    setEditingId(hall._id);
    setForm({ name: hall.name, rows: String(hall.rows), seatsPerRow: String(hall.seatsPerRow), blockedSeats: hall.blockedSeats.join(', ') });
    setMessage({ type: '', text: '' });
  }

  function reset() {
    setEditingId(null);
    setForm(EMPTY);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const body = {
      name: form.name.trim(),
      rows: Number(form.rows),
      seatsPerRow: Number(form.seatsPerRow),
      blockedSeats: form.blockedSeats.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean),
    };
    setSaving(true);
    try {
      if (editingId) await api.put(`/halls/${editingId}`, body);
      else await api.post('/halls', body);
      setMessage({ type: 'success', text: editingId ? 'Hall updated' : 'Hall added' });
      reset();
      reload();
    } catch (err) {
      setMessage({ type: 'error', text: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  }

  async function remove(hall) {
    try {
      await api.delete(`/halls/${hall._id}`);
      setMessage({ type: 'success', text: `${hall.name} deleted` });
      reload();
    } catch (err) {
      setMessage({ type: 'error', text: errorMessage(err) });
    }
  }

  return (
    <div className="admin-grid">
      <form className="card admin-form" onSubmit={handleSubmit}>
        <h2>{editingId ? 'Edit hall' : 'Add a hall'}</h2>
        <label>Name<input value={form.name} onChange={update('name')} required /></label>
        <div className="row">
          <label>Rows (1–26)<input type="number" min="1" max="26" value={form.rows} onChange={update('rows')} required /></label>
          <label>Seats per row (1–40)<input type="number" min="1" max="40" value={form.seatsPerRow} onChange={update('seatsPerRow')} required /></label>
        </div>
        <label>Blocked seats <span className="muted small">(e.g. A1, A12)</span><input value={form.blockedSeats} onChange={update('blockedSeats')} /></label>
        <div className="row">
          <button className="btn" type="submit" disabled={saving}>{saving ? 'Saving...' : editingId ? 'Save changes' : 'Add hall'}</button>
          {editingId && <button className="btn btn-ghost" type="button" onClick={reset}>Cancel</button>}
        </div>
      </form>

      <div>
        {message.text && <p className={message.type === 'error' ? 'alert' : 'success'} role="status">{message.text}</p>}
        {error && <ErrorMessage message={error} />}
        {!data ? <Loading /> : (
          <table className="table">
            <thead><tr><th>Hall</th><th>Layout</th><th>Seats</th><th>Blocked</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {data.halls.map((h) => (
                <tr key={h._id} className={editingId === h._id ? 'row-active' : ''}>
                  <td><strong>{h.name}</strong></td>
                  <td>{h.rows} × {h.seatsPerRow}</td>
                  <td>{h.rows * h.seatsPerRow - h.blockedSeats.length}</td>
                  <td className="muted">{h.blockedSeats.join(', ') || '—'}</td>
                  <td className="actions">
                    <button type="button" className="btn btn-ghost btn-small" onClick={() => startEdit(h)}>Edit</button>
                    <ConfirmButton label="Delete" confirmLabel="Delete" onConfirm={() => remove(h)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
