// Seat ids are a row letter followed by a seat number: A1, A2 ... B1 ...

function rowLetter(index) {
  return String.fromCharCode(65 + index); // 0 -> A, 1 -> B ...
}

// Every seat id in a hall, row by row
function allSeatIds(rows, seatsPerRow) {
  const seats = [];
  for (let r = 0; r < rows; r += 1) {
    for (let n = 1; n <= seatsPerRow; n += 1) {
      seats.push(`${rowLetter(r)}${n}`);
    }
  }
  return seats;
}

// True if seatId exists in a hall of this size
function isValidSeat(seatId, rows, seatsPerRow) {
  const match = /^([A-Z])(\d+)$/.exec(seatId);
  if (!match) return false;
  const rowIndex = match[1].charCodeAt(0) - 65;
  const number = Number(match[2]);
  return rowIndex < rows && number >= 1 && number <= seatsPerRow;
}

module.exports = { rowLetter, allSeatIds, isValidSeat };
