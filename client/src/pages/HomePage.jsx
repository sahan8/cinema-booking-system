import { useEffect, useState } from 'react';
import api from '../api/client';

// Placeholder until the movie list is built (next step in the plan)
export default function HomePage() {
  const [apiStatus, setApiStatus] = useState('checking');

  useEffect(() => {
    api.get('/health')
      .then(({ data }) => setApiStatus(data.status === 'ok' ? 'online' : 'error'))
      .catch(() => setApiStatus('offline'));
  }, []);

  return (
    <section>
      <h1>Now showing</h1>
      <p className="muted">Movies and showtimes will appear here.</p>
      <p className="muted small">Server: {apiStatus}</p>
    </section>
  );
}
