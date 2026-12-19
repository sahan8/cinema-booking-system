import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { errorMessage } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { validateRegistration } from '../auth/validation';

export default function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const from = location.state?.from || '/';
  if (user) return <Navigate to={from} replace />;

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    const problem = validateRegistration(form);
    if (problem) {
      setError(problem);
      return;
    }
    setError('');
    setBusy(true);
    try {
      await register(form.name.trim(), form.email.trim(), form.password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form className="card form" onSubmit={handleSubmit} noValidate>
      <h1>Create an account</h1>
      {error && <p className="alert" role="alert">{error}</p>}
      <label>
        Name
        <input autoComplete="name" value={form.name} onChange={update('name')} required />
      </label>
      <label>
        Email
        <input type="email" autoComplete="email" value={form.email} onChange={update('email')} required />
      </label>
      <label>
        Password <span className="muted">(at least 8 characters)</span>
        <input type="password" autoComplete="new-password" value={form.password} onChange={update('password')} required />
      </label>
      <label>
        Confirm password
        <input type="password" autoComplete="new-password" value={form.confirm} onChange={update('confirm')} required />
      </label>
      <button className="btn" type="submit" disabled={busy}>
        {busy ? 'Creating account...' : 'Sign up'}
      </button>
      <p className="muted">Already have an account? <Link to="/login" state={location.state}>Log in</Link></p>
    </form>
  );
}
