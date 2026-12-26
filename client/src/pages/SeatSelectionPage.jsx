import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import SeatGrid from '../components/SeatGrid';
import { ErrorMessage, Loading } from '../components/Status';
import { useAuth } from '../auth/useAuth';
import { useFetch } from '../hooks/useFetch';
import { useSeatMap } from '../hooks/useSeatMap';
import { formatDay, formatPrice, formatTime } from '../utils/format';

function formatCountdown(seconds) {
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export default function SeatSelectionPage() {
  const { id } = useParams();
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const showtimeReq = useFetch(`/showtimes/${id}`);
  const { map, seats, error, notice, pending, mySeats, secondsLeft, toggleSeat } = useSeatMap(id, token);

  const showtime = showtimeReq.data?.showtime;
  const loadError = showtimeReq.error || error;

  if (loadError) {
    return (
      <section>
        <ErrorMessage message={loadError} />
        <p><Link to="/">Back to movies</Link></p>
      </section>
    );
  }
  if (!showtime || !map) return <Loading text="Loading seats..." />;

  const total = mySeats.length * showtime.price;

  function handleSeatClick(seat) {
    if (!user) {
      navigate('/login', { state: { from: location.pathname } });
      return;
    }
    toggleSeat(seat);
  }

  return (
    <section className="seat-page">
      <Link to={`/movies/${showtime.movie._id}`} className="muted small">← {showtime.movie.title}</Link>
      <h1>Choose your seats</h1>
      <p className="muted">
        {showtime.movie.title} · {formatDay(showtime.startTime)} {formatTime(showtime.startTime)} · {showtime.hall.name} · {formatPrice(showtime.price)} per seat
      </p>

      {!user && <p className="info">You can look around, but please <Link to="/login" state={{ from: location.pathname }}>log in</Link> to choose seats.</p>}
      {notice && <p className="alert" role="alert">{notice}</p>}

      <SeatGrid seats={seats} seatsPerRow={map.seatsPerRow} pending={pending} onSeatClick={handleSeatClick} />

      <div className="summary card" aria-live="polite">
        <div>
          <strong>{mySeats.length ? mySeats.join(', ') : 'No seats chosen'}</strong>
          <div className="muted small">
            {mySeats.length > 0 && secondsLeft !== null
              ? <>Seats held for <span className={secondsLeft < 60 ? 'warn' : ''}>{formatCountdown(secondsLeft)}</span></>
              : 'Tap a seat to hold it for 5 minutes'}
          </div>
        </div>
        <div className="summary-right">
          <strong>{formatPrice(total)}</strong>
          <button
            type="button"
            className="btn"
            disabled={mySeats.length === 0}
            onClick={() => navigate(`/showtimes/${id}/checkout`, { state: { seats: mySeats } })}
          >
            Continue
          </button>
        </div>
      </div>
    </section>
  );
}
