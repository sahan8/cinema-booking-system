import { useState } from 'react';
import api, { errorMessage } from '../../api/client';
import ConfirmButton from '../../components/ConfirmButton';
import { ErrorMessage, Loading } from '../../components/Status';
import { useFetch } from '../../hooks/useFetch';
import { formatDuration } from '../../utils/format';

const EMPTY = { title: '', description: '', genres: '', durationMins: '', posterUrl: '', releaseDate: '' };

function toForm(movie) {
  return {
    title: movie.title,
    description: movie.description || '',
    genres: movie.genres.join(', '),
    durationMins: String(movie.durationMins),
    posterUrl: movie.posterUrl || '',
    releaseDate: movie.releaseDate ? movie.releaseDate.slice(0, 10) : '',
  };
}

function toBody(form) {
  return {
    title: form.title.trim(),
    description: form.description.trim(),
    genres: form.genres.split(',').map((g) => g.trim()).filter(Boolean),
    durationMins: Number(form.durationMins),
    posterUrl: form.posterUrl.trim(),
    releaseDate: form.releaseDate || undefined,
  };
}

export default function AdminMoviesPage() {
  const { data, error, reload } = useFetch('/movies');
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  function startEdit(movie) {
    setEditingId(movie._id);
    setForm(toForm(movie));
    setMessage({ type: '', text: '' });
  }

  function reset() {
    setEditingId(null);
    setForm(EMPTY);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) await api.put(`/movies/${editingId}`, toBody(form));
      else await api.post('/movies', toBody(form));
      setMessage({ type: 'success', text: editingId ? 'Movie updated' : 'Movie added' });
      reset();
      reload();
    } catch (err) {
      setMessage({ type: 'error', text: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  }

  async function remove(movie) {
    try {
      await api.delete(`/movies/${movie._id}`);
      setMessage({ type: 'success', text: `${movie.title} deleted` });
      if (editingId === movie._id) reset();
      reload();
    } catch (err) {
      setMessage({ type: 'error', text: errorMessage(err) });
    }
  }

  return (
    <div className="admin-grid">
      <form className="card admin-form" onSubmit={handleSubmit}>
        <h2>{editingId ? 'Edit movie' : 'Add a movie'}</h2>
        <label>Title<input value={form.title} onChange={update('title')} required /></label>
        <label>Genres <span className="muted small">(comma separated)</span><input value={form.genres} onChange={update('genres')} placeholder="Drama, Family" /></label>
        <label>Length in minutes<input type="number" min="1" value={form.durationMins} onChange={update('durationMins')} required /></label>
        <label>Release date<input type="date" value={form.releaseDate} onChange={update('releaseDate')} /></label>
        <label>Poster URL <span className="muted small">(optional)</span><input type="url" value={form.posterUrl} onChange={update('posterUrl')} /></label>
        <label>Description<textarea rows="3" value={form.description} onChange={update('description')} /></label>
        <div className="row">
          <button className="btn" type="submit" disabled={saving}>{saving ? 'Saving...' : editingId ? 'Save changes' : 'Add movie'}</button>
          {editingId && <button className="btn btn-ghost" type="button" onClick={reset}>Cancel</button>}
        </div>
      </form>

      <div>
        {message.text && <p className={message.type === 'error' ? 'alert' : 'success'} role="status">{message.text}</p>}
        {error && <ErrorMessage message={error} />}
        {!data ? <Loading /> : (
          <table className="table">
            <thead><tr><th>Title</th><th>Genres</th><th>Length</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {data.movies.map((m) => (
                <tr key={m._id} className={editingId === m._id ? 'row-active' : ''}>
                  <td><strong>{m.title}</strong></td>
                  <td className="muted">{m.genres.join(', ')}</td>
                  <td>{formatDuration(m.durationMins)}</td>
                  <td className="actions">
                    <button type="button" className="btn btn-ghost btn-small" onClick={() => startEdit(m)}>Edit</button>
                    <ConfirmButton label="Delete" confirmLabel="Delete" onConfirm={() => remove(m)} />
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
