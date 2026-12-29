import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import api, { errorMessage } from '../api/client';

// Keeps a showtime's seat map up to date in real time.
// - loads the map over REST
// - joins the showtime's Socket.IO room and applies other people's changes
// - holds and releases the current user's seats
export function useSeatMap(showtimeId, token) {
  const [map, setMap] = useState(null); // { rows, seatsPerRow, seats: [{ id, status, mine, expiresAt }] }
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const socketRef = useRef(null);
  const mapRef = useRef(null);
  const [pending, setPending] = useState(() => new Set());
  const [now, setNow] = useState(() => Date.now());

  const setSeat = useCallback((seatId, changes) => {
    setMap((current) => current && {
      ...current,
      seats: current.seats.map((s) => (s.id === seatId ? { id: s.id, ...changes } : s)),
    });
  }, []);

  const load = useCallback(() => {
    return api.get(`/showtimes/${showtimeId}/seats`)
      .then(({ data }) => {
        setMap(data);
        setError('');
      })
      .catch((err) => setError(errorMessage(err)));
  }, [showtimeId]);

  // Live updates. A new connection is made when the showtime or the login changes.
  useEffect(() => {
    const s = io({ auth: token ? { token } : {} });

    // On every (re)connect: join the room, then reload so nothing missed while offline is lost
    s.on('connect', () => {
      s.emit('showtime:join', { showtimeId }, () => load());
    });
    s.on('connect_error', () => setNotice('Live updates are paused. Trying to reconnect...'));
    s.on('connect', () => setNotice(''));

    s.on('seat:held', ({ seatId }) => setSeat(seatId, { status: 'held', mine: false }));
    s.on('seat:booked', ({ seatId }) => setSeat(seatId, { status: 'booked' }));
    s.on('seat:released', ({ seatId }) => setSeat(seatId, { status: 'free' }));

    socketRef.current = s;
    return () => {
      s.emit('showtime:leave', { showtimeId });
      s.disconnect();
      socketRef.current = null;
    };
  }, [showtimeId, token, load, setSeat]);

  useEffect(() => {
    mapRef.current = map;
  }, [map]);

  // A clock for the hold countdown. When the user's own hold runs out, their seats
  // are freed on screen straight away and they are told why.
  useEffect(() => {
    const timer = setInterval(() => {
      const t = Date.now();
      setNow(t);
      const expired = (mapRef.current?.seats || []).filter((s) => s.mine && new Date(s.expiresAt).getTime() <= t);
      if (expired.length > 0) {
        const ids = new Set(expired.map((s) => s.id));
        setMap((current) => current && {
          ...current,
          seats: current.seats.map((s) => (ids.has(s.id) ? { id: s.id, status: 'free' } : s)),
        });
        setNotice('Your 5-minute hold ran out, so your seats were released. Please choose them again.');
      }
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // My holds that have run out count as free straight away
  // (the server's expiry job also tells everyone within 30 seconds)
  const seats = (map?.seats || []).map((s) =>
    s.mine && new Date(s.expiresAt).getTime() <= now ? { id: s.id, status: 'free' } : s
  );
  const mySeats = seats.filter((s) => s.mine).map((s) => s.id);
  const expiries = seats.filter((s) => s.mine).map((s) => new Date(s.expiresAt).getTime());
  const secondsLeft = expiries.length ? Math.max(0, Math.round((Math.min(...expiries) - now) / 1000)) : null;

  const toggleSeat = useCallback((seat) => {
    const socket = socketRef.current;
    if (!socket || pending.has(seat.id)) return;
    const releasing = seat.mine;
    if (!releasing && seat.status !== 'free') return;

    setNotice('');
    setPending((p) => new Set(p).add(seat.id));
    const done = () => setPending((p) => {
      const next = new Set(p);
      next.delete(seat.id);
      return next;
    });

    socket.emit(releasing ? 'seat:unhold' : 'seat:hold', { showtimeId, seatId: seat.id }, (res) => {
      done();
      if (res?.ok) {
        setSeat(seat.id, releasing ? { status: 'free' } : { status: 'held', mine: true, expiresAt: res.expiresAt });
        return;
      }
      setNotice(res?.message || 'Something went wrong. Please try again.');
      if (res?.status === 409) setSeat(seat.id, { status: 'held', mine: false }); // someone was faster
    });
  }, [pending, showtimeId, setSeat]);

  return { map, seats, error, notice, pending, mySeats, secondsLeft, toggleSeat };
}
