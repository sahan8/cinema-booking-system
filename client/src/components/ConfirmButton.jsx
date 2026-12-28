import { useState } from 'react';

// A button that asks "are you sure?" inline before doing something that can't be undone
export default function ConfirmButton({ label, confirmLabel = 'Yes', onConfirm, className = 'btn btn-ghost btn-small' }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!asking) {
    return <button type="button" className={className} onClick={() => setAsking(true)}>{label}</button>;
  }

  async function confirm() {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
      setAsking(false);
    }
  }

  return (
    <span className="confirm-inline">
      <button type="button" className="btn btn-small" onClick={confirm} disabled={busy}>{busy ? '...' : confirmLabel}</button>
      <button type="button" className="btn btn-ghost btn-small" onClick={() => setAsking(false)} disabled={busy}>No</button>
    </span>
  );
}
