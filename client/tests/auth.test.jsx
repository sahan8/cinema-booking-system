import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route } from 'react-router-dom';
import api from '../src/api/client';
import LoginPage from '../src/pages/LoginPage';
import RegisterPage from '../src/pages/RegisterPage';
import ProtectedRoute from '../src/components/ProtectedRoute';
import { apiError, logInAs, renderRoutes } from './helpers';

// The API is replaced with fakes so each test decides what the server answers
vi.mock('../src/api/client', async (importOriginal) => (await import('./apiMock')).mockApiModule(importOriginal));

beforeEach(() => {
  vi.resetAllMocks();
  api.get.mockResolvedValue({ data: {} }); // the saved-token check on page load
});

describe('Log in page', () => {
  const routes = [
    <Route key="login" path="/login" element={<LoginPage />} />,
    <Route key="home" path="/" element={<p>Home page</p>} />,
  ];

  async function fillIn(email, password) {
    await userEvent.type(screen.getByLabelText('Email'), email);
    await userEvent.type(screen.getByLabelText('Password'), password);
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
  }

  it('logs in, saves the token and goes to the home page', async () => {
    api.post.mockResolvedValue({ data: { token: 'abc', user: { id: '1', name: 'Amal', role: 'customer' } } });
    renderRoutes(routes, '/login');

    await fillIn('amal@test.com', 'password123');

    expect(await screen.findByText('Home page')).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith('/auth/login', { email: 'amal@test.com', password: 'password123' });
    expect(localStorage.getItem('cinema.token')).toBe('abc');
  });

  it('shows the server\'s message when the password is wrong', async () => {
    api.post.mockRejectedValue(apiError(401, 'Invalid email or password'));
    renderRoutes(routes, '/login');

    await fillIn('amal@test.com', 'wrongpass1');

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(localStorage.getItem('cinema.token')).toBeNull();
  });
});

describe('Sign up page', () => {
  it('catches mismatched passwords before calling the server', async () => {
    renderRoutes(<Route path="/register" element={<RegisterPage />} />, '/register');

    await userEvent.type(screen.getByLabelText('Name'), 'Amal');
    await userEvent.type(screen.getByLabelText('Email'), 'amal@test.com');
    await userEvent.type(screen.getByLabelText(/^Password/), 'password123');
    await userEvent.type(screen.getByLabelText('Confirm password'), 'password999');
    await userEvent.click(screen.getByRole('button', { name: 'Sign up' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Passwords do not match');
    expect(api.post).not.toHaveBeenCalled();
  });
});

describe('Protected pages', () => {
  function routes(adminOnly) {
    return [
      <Route key="home" path="/" element={<p>Home page</p>} />,
      <Route key="login" path="/login" element={<p>Login screen</p>} />,
      <Route key="secret" element={<ProtectedRoute adminOnly={adminOnly} />}>
        <Route path="/secret" element={<p>Secret page</p>} />
      </Route>,
    ];
  }

  it('sends a guest to the login page', async () => {
    renderRoutes(routes(false), '/secret');
    expect(await screen.findByText('Login screen')).toBeInTheDocument();
  });

  it('lets a logged-in customer see customer pages', async () => {
    logInAs({ id: '1', name: 'Amal', role: 'customer' });
    renderRoutes(routes(false), '/secret');
    expect(await screen.findByText('Secret page')).toBeInTheDocument();
  });

  it('keeps customers out of admin pages', async () => {
    logInAs({ id: '1', name: 'Amal', role: 'customer' });
    renderRoutes(routes(true), '/secret');
    expect(await screen.findByText('Home page')).toBeInTheDocument();
  });

  it('lets admins into admin pages', async () => {
    logInAs({ id: '9', name: 'Staff', role: 'admin' });
    renderRoutes(routes(true), '/secret');
    expect(await screen.findByText('Secret page')).toBeInTheDocument();
  });

  it('logs the user out when the saved token is no longer accepted', async () => {
    logInAs({ id: '1', name: 'Amal', role: 'customer' });
    api.get.mockRejectedValue(apiError(401, 'Invalid or expired token'));
    renderRoutes(routes(false), '/secret');
    expect(await screen.findByText('Login screen')).toBeInTheDocument();
    expect(localStorage.getItem('cinema.token')).toBeNull();
  });
});
