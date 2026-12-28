import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route } from 'react-router-dom';
import api from '../src/api/client';
import TicketCheckPage from '../src/pages/admin/TicketCheckPage';
import { apiError, logInAs, renderRoutes } from './helpers';

// The API is replaced with fakes so each test decides what the server answers
vi.mock('../src/api/client', async (importOriginal) => (await import('./apiMock')).mockApiModule(importOriginal));

const ticket = {
  ticketCode: '6EE46F9D0F',
  movie: 'Ocean of Stars',
  hall: 'Hall 1',
  startTime: '2026-12-30T08:30:00Z',
  seats: ['E6', 'E7'],
};

beforeEach(() => {
  vi.resetAllMocks();
  api.get.mockResolvedValue({ data: {} });
  logInAs({ id: '9', name: 'Staff', role: 'admin' });
});

async function check(code) {
  renderRoutes(<Route path="/" element={<TicketCheckPage />} />);
  await userEvent.type(screen.getByLabelText('Ticket code'), `${code}{Enter}`);
}

describe('Ticket check', () => {
  it('turns typed codes into capitals and sends them to the server', async () => {
    api.post.mockResolvedValue({ data: { valid: true, ...ticket } });
    await check('6ee46f9d0f');
    expect(api.post).toHaveBeenCalledWith('/bookings/verify', { ticketCode: '6EE46F9D0F' });
  });

  it('shows a clear green result for a valid ticket', async () => {
    api.post.mockResolvedValue({ data: { valid: true, ...ticket } });
    await check('6EE46F9D0F');
    expect(await screen.findByRole('status')).toHaveTextContent('Valid ticket');
    expect(screen.getByRole('status')).toHaveTextContent('E6, E7');
  });

  it('explains why a ticket is refused', async () => {
    api.post.mockResolvedValue({ data: { valid: false, reason: 'Ticket already used', ...ticket } });
    await check('6EE46F9D0F');
    expect(await screen.findByRole('status')).toHaveTextContent('Ticket already used');
  });

  it('shows an error for an unknown code', async () => {
    api.post.mockRejectedValue(apiError(404, 'Ticket not found'));
    await check('NOPE123456');
    expect(await screen.findByRole('alert')).toHaveTextContent('Ticket not found');
  });
});
