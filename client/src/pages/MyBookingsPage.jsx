import { Link } from 'react-router-dom';
import { ErrorMessage, Loading } from '../components/Status';
import { useFetch } from '../hooks/useFetch';
import { formatDay, formatPrice, formatTime } from '../utils/format';

function statusOf(booking) {
  if (booking.status === 'cancelled') return 'Cancelled';
  if (booking.checkedInAt) return 'Used';
  if (new Date(booking.showtime.startTime) <= new Date()) return 'Past';
  return 'Upcoming';
}

function BookingRow({ booking }) {
  const status = statusOf(booking);
  return (
    <li>
      <Link to={`/bookings/${booking._id}`} className="booking-row">
        <div>
          <strong>{booking.showtime.movie.title}</strong>
          <div className="muted small">
            {formatDay(booking.showtime.startTime)}, {formatTime(booking.showtime.startTime)} · {booking.showtime.hall.name} · Seats {booking.seats.join(', ')}
          </div>
        </div>
        <div className="booking-row-right">
          <span className={`badge badge-${status.toLowerCase()}`}>{status}</span>
          <span className="muted small">{formatPrice(booking.totalPrice)}</span>
        </div>
      </Link>
    </li>
  );
}

export default function MyBookingsPage() {
  const { data, error, loading } = useFetch('/bookings/me');

  if (error) return <ErrorMessage message={error} />;
  if (loading || !data) return <Loading text="Loading your bookings..." />;

  const upcoming = data.bookings.filter((b) => statusOf(b) === 'Upcoming')
    .sort((a, b) => new Date(a.showtime.startTime) - new Date(b.showtime.startTime));
  const others = data.bookings.filter((b) => statusOf(b) !== 'Upcoming');

  return (
    <section>
      <h1>My bookings</h1>
      {data.bookings.length === 0 && (
        <p className="muted">You have no bookings yet. <Link to="/">Find a movie</Link></p>
      )}
      {upcoming.length > 0 && (
        <>
          <h2>Upcoming</h2>
          <ul className="booking-list">{upcoming.map((b) => <BookingRow key={b._id} booking={b} />)}</ul>
        </>
      )}
      {others.length > 0 && (
        <>
          <h2>Past and cancelled</h2>
          <ul className="booking-list">{others.map((b) => <BookingRow key={b._id} booking={b} />)}</ul>
        </>
      )}
    </section>
  );
}
