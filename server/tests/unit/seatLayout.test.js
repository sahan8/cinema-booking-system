const { allSeatIds, isValidSeat } = require('../../src/services/seatLayout');

describe('allSeatIds', () => {
  it('lists every seat row by row', () => {
    expect(allSeatIds(2, 3)).toEqual(['A1', 'A2', 'A3', 'B1', 'B2', 'B3']);
  });
});

describe('isValidSeat', () => {
  it('accepts seats inside the hall', () => {
    expect(isValidSeat('A1', 5, 10)).toBe(true);
    expect(isValidSeat('E10', 5, 10)).toBe(true);
  });

  it('rejects seats outside the hall or badly written', () => {
    expect(isValidSeat('F1', 5, 10)).toBe(false); // row F in a 5-row hall
    expect(isValidSeat('A11', 5, 10)).toBe(false); // seat 11 in a 10-seat row
    expect(isValidSeat('A0', 5, 10)).toBe(false);
    expect(isValidSeat('1A', 5, 10)).toBe(false);
  });
});
