import { useEffect, useState } from 'react';

export default function App() {
  const [status, setStatus] = useState('Checking...');

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => setStatus(data.status === 'ok' ? 'API OK' : 'API error'))
      .catch(() => setStatus('API unreachable'));
  }, []);

  return <h1>Cinema Booking: {status}</h1>;
}