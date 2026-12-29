import { useState } from 'react';
import api, { errorMessage } from '../../api/client';
import { useAuth } from '../../auth/useAuth';
import { ErrorMessage, Loading } from '../../components/Status';
import { useFetch } from '../../hooks/useFetch';
import ConfirmButton from '../../components/ConfirmButton';

export default function AdminUsersPage() {
  const { user: me } = useAuth();
  const { data, error, reload } = useFetch('/users');
  const [message, setMessage] = useState({ type: '', text: '' });

  async function setActive(user, isActive) {
    try {
      await api.patch(`/users/${user.id}/status`, { isActive });
      setMessage({ type: 'success', text: `${user.name} ${isActive ? 'enabled' : 'disabled'}` });
      reload();
    } catch (err) {
      setMessage({ type: 'error', text: errorMessage(err) });
    }
  }

  if (error) return <ErrorMessage message={error} />;
  if (!data) return <Loading />;

  return (
    <div>
      {message.text && <p className={message.type === 'error' ? 'alert' : 'success'} role="status">{message.text}</p>}
      <table className="table">
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th aria-label="Actions" /></tr></thead>
        <tbody>
          {data.users.map((u) => (
            <tr key={u.id}>
              <td><strong>{u.name}</strong></td>
              <td className="muted">{u.email}</td>
              <td>{u.role === 'admin' ? 'Admin' : 'Customer'}</td>
              <td><span className={`badge ${u.isActive ? 'badge-upcoming' : 'badge-cancelled'}`}>{u.isActive ? 'Active' : 'Disabled'}</span></td>
              <td className="actions">
                {u.id !== me?.id && (u.isActive ? (
                  <ConfirmButton label="Disable" confirmLabel="Disable" onConfirm={() => setActive(u, false)} />
                ) : (
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => setActive(u, true)}>Enable</button>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">A disabled user can no longer log in. You can't disable your own account.</p>
    </div>
  );
}
