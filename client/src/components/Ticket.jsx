import { QRCodeSVG } from 'qrcode.react';
import { formatDay, formatPrice, formatTime } from '../utils/format';

// A booking shown as a ticket. Staff scan the QR code (the ticket code) at the entrance.
export default function Ticket({ booking }) {
  const { showtime } = booking;
  const cancelled = booking.status === 'cancelled';

  return (
    <article className={`ticket ${cancelled ? 'ticket-cancelled' : ''}`}>
      <div className="ticket-main">
        <p className="muted small">{cancelled ? 'Cancelled' : booking.checkedInAt ? 'Used' : 'Admit'} · {booking.seats.length} {booking.seats.length === 1 ? 'person' : 'people'}</p>
        <h2>{showtime.movie.title}</h2>
        <dl className="details">
          <dt>When</dt><dd>{formatDay(showtime.startTime)}, {formatTime(showtime.startTime)}</dd>
          <dt>Hall</dt><dd>{showtime.hall.name}</dd>
          <dt>Seats</dt><dd>{booking.seats.join(', ')}</dd>
          <dt>Paid</dt><dd>{formatPrice(booking.totalPrice)}</dd>
        </dl>
      </div>
      <div className="ticket-stub">
        {cancelled ? (
          <p className="muted center">No longer valid</p>
        ) : (
          <QRCodeSVG value={booking.ticketCode} size={132} bgColor="#ffffff" fgColor="#0f1115" includeMargin aria-label={`QR code for ticket ${booking.ticketCode}`} />
        )}
        <code className="ticket-code">{booking.ticketCode}</code>
      </div>
    </article>
  );
}
