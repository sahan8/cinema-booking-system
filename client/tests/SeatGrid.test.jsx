import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SeatGrid from '../src/components/SeatGrid';

const seats = [
  { id: 'A1', status: 'blocked' },
  { id: 'A2', status: 'free' },
  { id: 'A3', status: 'booked' },
  { id: 'B1', status: 'held', mine: false },
  { id: 'B2', status: 'held', mine: true, expiresAt: '2099-01-01T00:00:00Z' },
  { id: 'B3', status: 'free' },
];

function renderGrid(props = {}) {
  const onSeatClick = vi.fn();
  render(<SeatGrid seats={seats} seatsPerRow={3} pending={new Set()} onSeatClick={onSeatClick} {...props} />);
  return onSeatClick;
}

describe('SeatGrid', () => {
  it('draws one row per letter', () => {
    renderGrid();
    expect(screen.getAllByRole('button')).toHaveLength(6);
    expect(screen.getByRole('button', { name: 'Seat B3, available' })).toHaveTextContent('3');
  });

  it('lets you click free seats and your own seats', async () => {
    const onSeatClick = renderGrid();
    await userEvent.click(screen.getByRole('button', { name: 'Seat A2, available' }));
    await userEvent.click(screen.getByRole('button', { name: 'Seat B2, held by you' }));
    expect(onSeatClick.mock.calls.map(([seat]) => seat.id)).toEqual(['A2', 'B2']);
  });

  it('does not let you click booked, blocked or other people\'s seats', () => {
    renderGrid();
    expect(screen.getByRole('button', { name: 'Seat A1, not available' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Seat A3, already booked' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Seat B1, held by someone else' })).toBeDisabled();
  });

  it('marks your own seats as pressed', () => {
    renderGrid();
    expect(screen.getByRole('button', { name: 'Seat B2, held by you' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('disables a seat while its request is still on the way', () => {
    renderGrid({ pending: new Set(['A2']) });
    expect(screen.getByRole('button', { name: 'Seat A2, available' })).toBeDisabled();
  });
});
