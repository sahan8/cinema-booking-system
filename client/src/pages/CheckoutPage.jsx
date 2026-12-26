import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { ErrorMessage, Loading } from '../components/Status';
import { useAuth } from '../auth/useAuth';
import { useFetch } from '../hooks/useFetch';
import { useSeatMap } from '../hooks/useSeatMap';
import { formatCountdown, formatDay, formatPrice, formatTime } from '../utils/format';

// Step 2 of booking: check the order and confirm with a mock payment.
// The seats come from the server (the user's current holds), not from the
// previous page, so a refresh or an expired hold is always handled correctly.
export default function CheckoutPage() {
  const { id } = useParams();
  const { token } = useAuth();
  const navigate = useNavigate();
  const showtimeReq = useFetch(`/showtimes/${id}`);
  const { map, error, mySeats, secondsLeft } = useSeatMap(id, token);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState('');

  const showtime = showtimeReq.data?.showtime;
  if (showtimeReq.error || error) return <ErrorMessage message={showtimeReq.error || error} />;
  if (!showtime || !map) return <Loading />;

  if (mySeats.length === 0 && !paying) {
    return (
      <section className="card form">
        <h1>Your seats are no longer held</h1>
        <p className="muted">Seats are held for 5 minutes. Please choose them again.</p>
        <Link to={`/showtimes/${id}`} className="btn">Choose seats</Link>
      </section>
    );
  }

  const total = mySeats.length * showtime.price;

  async function handlePay() {
    setPayError('');
    setPaying(true);
    try {
      const { data } = await api.post('/bookings', { showtimeId: id, seats: mySeats });
      navigate(`/bookings/${data.booking._id}`, { replace: true, state: { justBooked: true } });
    } catch (err) {
      setPayError(errorMessage(err));
      setPaying(false);
    }
  }

  return (
    <section className="checkout">
      <Link to={`/showtimes/${id}`} className="muted small">← Change seats</Link>
      <h1>Checkout</h1>

      <div className="card order">
        <h2>{showtime.movie.title}</h2>
        <dl className="details">
          <dt>When</dt><dd>{formatDay(showtime.startTime)}, {formatTime(showtime.startTime)}</dd>
          <dt>Hall</dt><dd>{showtime.hall.name}</dd>
          <dt>Seats</dt><dd>{mySeats.join(', ')}</dd>
          <dt>Price</dt><dd>{mySeats.length} × {formatPrice(showtime.price)}</dd>
          <dt className="total">Total</dt><dd className="total">{formatPrice(total)}</dd>
        </dl>
        {secondsLeft !== null && (
          <p className="muted small">
            Seats held for <span className={secondsLeft < 60 ? 'warn' : ''}>{formatCountdown(secondsLeft)}</span>
          </p>
        )}
      </div>

      <div className="card payment">
        <h2>Payment</h2>
        <p className="info small">This is a demo. No real payment is taken and no card details are needed.</p>
        {payError && <p className="alert" role="alert">{payError}</p>}
        <button type="button" className="btn btn-block" onClick={handlePay} disabled={paying}>
          {paying ? 'Confirming...' : `Pay ${formatPrice(total)}`}
        </button>
      </div>
    </section>
  );
}
