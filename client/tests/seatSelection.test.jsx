import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route } from 'react-router-dom';
import api from '../src/api/client';
import SeatSelectionPage from '../src/pages/SeatSelectionPage';
import { logInAs, renderRoutes } from './helpers';

// The API is replaced with fakes so each test decides what the server answers
vi.mock('../src/api/client', async (importOriginal) => (await import('./apiMock')).mockApiModule(importOriginal));

// A fake Socket.IO connection so the page can be tested without a server
const fakeSocket = vi.hoisted(() => {
  const handlers = {};
  return {
    handlers,
    emitted: [],
    on(event, fn) {
      (handlers[event] ||= []).push(fn);
      if (event === 'connect') setTimeout(fn, 0); // pretend the connection opens straight away
    },
    emit(event, payload, ack) {
      this.emitted.push({ event, payload });
      this.reply?.(event, payload, ack);
    },
    disconnect() {},
    fire(event, payload) {
      (handlers[event] || []).forEach((fn) => fn(payload));
    },
  };
});
vi.mock('socket.io-client', () => ({ io: () => fakeSocket }));

const showtime = {
  _id: 's1',
  startTime: '2099-01-01T08:30:00Z',
  price: 1500,
  hall: { name: 'Hall 2' },
  movie: { _id: 'm1', title: 'Little Tusker' },
};
const seatMap = {
  rows: 1,
  seatsPerRow: 3,
  seats: [
    { id: 'A1', status: 'free' },
    { id: 'A2', status: 'free' },
    { id: 'A3', status: 'free' },
  ],
};

beforeEach(() => {
  vi.resetAllMocks();
  fakeSocket.emitted = [];
  Object.keys(fakeSocket.handlers).forEach((k) => delete fakeSocket.handlers[k]);
  fakeSocket.reply = (event, payload, ack) => {
    if (event === 'seat:hold') ack({ ok: true, seatId: payload.seatId, expiresAt: new Date(Date.now() + 300000).toISOString() });
    else ack?.({ ok: true });
  };
  api.get.mockImplementation((url) => {
    if (url === '/showtimes/s1') return Promise.resolve({ data: { showtime } });
    if (url === '/showtimes/s1/seats') return Promise.resolve({ data: seatMap });
    return Promise.resolve({ data: {} });
  });
});

function renderPage() {
  return renderRoutes(
    [
      <Route key="seats" path="/showtimes/:id" element={<SeatSelectionPage />} />,
      <Route key="login" path="/login" element={<p>Login screen</p>} />,
    ],
    '/showtimes/s1'
  );
}

describe('Seat selection page', () => {
  it('holds a seat, shows the total and starts the countdown', async () => {
    logInAs({ id: '1', name: 'Amal', role: 'customer' });
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Seat A2, available' }));

    expect(fakeSocket.emitted).toContainEqual({ event: 'seat:hold', payload: { showtimeId: 's1', seatId: 'A2' } });
    expect(screen.getByRole('button', { name: 'Seat A2, held by you' })).toBeInTheDocument();
    expect(screen.getByText('LKR 1,500')).toBeInTheDocument();
    expect(screen.getByText(/Seats held for/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled();
  });

  it('updates live when someone else holds or books a seat', async () => {
    logInAs({ id: '1', name: 'Amal', role: 'customer' });
    renderPage();
    await screen.findByRole('button', { name: 'Seat A1, available' });

    act(() => fakeSocket.fire('seat:held', { seatId: 'A1' }));
    expect(screen.getByRole('button', { name: 'Seat A1, held by someone else' })).toBeDisabled();

    act(() => fakeSocket.fire('seat:booked', { seatId: 'A3' }));
    expect(screen.getByRole('button', { name: 'Seat A3, already booked' })).toBeDisabled();

    act(() => fakeSocket.fire('seat:released', { seatId: 'A1' }));
    expect(screen.getByRole('button', { name: 'Seat A1, available' })).toBeEnabled();
  });

  it('shows the server\'s message when someone else was faster', async () => {
    logInAs({ id: '1', name: 'Amal', role: 'customer' });
    fakeSocket.reply = (event, payload, ack) => {
      if (event === 'seat:hold') ack({ ok: false, status: 409, message: 'Seat A2 is already taken' });
      else ack?.({ ok: true });
    };
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Seat A2, available' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Seat A2 is already taken');
    expect(screen.getByRole('button', { name: 'Seat A2, held by someone else' })).toBeDisabled();
  });

  it('tells the user when their hold runs out and frees the seat', async () => {
    logInAs({ id: '1', name: 'Amal', role: 'customer' });
    fakeSocket.reply = (event, payload, ack) => {
      if (event === 'seat:hold') ack({ ok: true, seatId: payload.seatId, expiresAt: new Date(Date.now() + 1000).toISOString() });
      else ack?.({ ok: true });
    };
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Seat A2, available' }));
    expect(screen.getByRole('button', { name: 'Seat A2, held by you' })).toBeInTheDocument();

    expect(await screen.findByRole('alert', {}, { timeout: 4000 })).toHaveTextContent('hold ran out');
    expect(screen.getByRole('button', { name: 'Seat A2, available' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  });

  it('asks guests to log in before choosing a seat', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Seat A2, available' }));
    expect(await screen.findByText('Login screen')).toBeInTheDocument();
    expect(fakeSocket.emitted.map((e) => e.event)).not.toContain('seat:hold');
  });
});
