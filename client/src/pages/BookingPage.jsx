import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import Ticket from '../components/Ticket';
import { ErrorMessage, Loading } from '../components/Status';
import { useFetch } from '../hooks/useFetch';

export default function BookingPage() {
  const { id } = useParams();
  const location = useLocation();
  const { data, error } = useFetch(`/bookings/${id}`);
  const [updated, setUpdated] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cancelError, setCancelError] = useState('');

  if (error) {
    return (
      <section>
        <ErrorMessage message={error} />
        <p><Link to="/bookings">Back to my bookings</Link></p>
      </section>
    );
  }
  if (!data) return <Loading />;

  const booking = updated || data.booking;
  const canCancel = booking.status === 'confirmed' && !booking.checkedInAt && new Date(booking.showtime.startTime) > new Date();

  async function handleCancel() {
    setBusy(true);
    setCancelError('');
    try {
      const res = await api.patch(`/bookings/${id}/cancel`);
      setUpdated({ ...booking, ...res.data.booking, showtime: booking.showtime });
      setConfirming(false);
    } catch (err) {
      setCancelError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="booking-page">
      <Link to="/bookings" className="muted small">← My bookings</Link>

      {location.state?.justBooked && booking.status === 'confirmed' && (
        <div className="success" role="status">
          <strong>Booking confirmed!</strong> Show this QR code at the entrance.
        </div>
      )}
      {booking.status === 'cancelled' && updated && (
        <div className="info" role="status">Your booking has been cancelled and the seats are free again.</div>
      )}

      <Ticket booking={booking} />

      {cancelError && <ErrorMessage message={cancelError} />}
      {canCancel && !confirming && (
        <button type="button" className="btn btn-ghost" onClick={() => setConfirming(true)}>Cancel booking</button>
      )}
      {canCancel && confirming && (
        <div className="card confirm">
          <p>Cancel this booking? Your seats will be released for other people.</p>
          <div className="row">
            <button type="button" className="btn" onClick={handleCancel} disabled={busy}>{busy ? 'Cancelling...' : 'Yes, cancel'}</button>
            <button type="button" className="btn btn-ghost" onClick={() => setConfirming(false)} disabled={busy}>Keep booking</button>
          </div>
        </div>
      )}
    </section>
  );
}
