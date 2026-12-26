import { seatClass, seatLabel } from '../utils/seats';

// Draws the hall: one row per letter, seats numbered left to right, screen at the top
export default function SeatGrid({ seats, seatsPerRow, pending, onSeatClick }) {
  const rows = [];
  for (let i = 0; i < seats.length; i += seatsPerRow) rows.push(seats.slice(i, i + seatsPerRow));

  return (
    <div className="hall">
      <div className="screen" aria-hidden="true">Screen</div>
      <div className="seat-rows" role="group" aria-label="Seats">
        {rows.map((row) => {
          const letter = row[0].id.replace(/\d+/, '');
          return (
            <div className="seat-row" key={letter}>
              <span className="row-label" aria-hidden="true">{letter}</span>
              {row.map((seat) => {
                const clickable = seat.mine || seat.status === 'free';
                return (
                  <button
                    type="button"
                    key={seat.id}
                    className={seatClass(seat)}
                    aria-label={seatLabel(seat)}
                    aria-pressed={Boolean(seat.mine)}
                    disabled={!clickable || pending.has(seat.id)}
                    onClick={() => onSeatClick(seat)}
                  >
                    {seat.id.replace(/^[A-Z]+/, '')}
                  </button>
                );
              })}
              <span className="row-label" aria-hidden="true">{letter}</span>
            </div>
          );
        })}
      </div>
      <ul className="legend">
        <li><span className="seat seat-free" /> Available</li>
        <li><span className="seat seat-mine" /> Your seats</li>
        <li><span className="seat seat-held" /> Held</li>
        <li><span className="seat seat-booked" /> Booked</li>
        <li><span className="seat seat-blocked" /> Not available</li>
      </ul>
    </div>
  );
}
