// How each seat looks and how a screen reader describes it
const LABELS = {
  free: 'available',
  held: 'held by someone else',
  booked: 'already booked',
  blocked: 'not available',
};

export function seatClass(seat) {
  if (seat.mine) return 'seat seat-mine';
  return `seat seat-${seat.status}`;
}

export function seatLabel(seat) {
  return `Seat ${seat.id}, ${seat.mine ? 'held by you' : LABELS[seat.status]}`;
}
