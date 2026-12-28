import { render } from '@testing-library/react';
import { MemoryRouter, Routes } from 'react-router-dom';
import { AuthProvider } from '../src/auth/AuthProvider';

// Renders some routes inside the router and login state, the same way the real app does,
// starting at the address `at`. Extra routes let a test check where a redirect ends up.
export function renderRoutes(routes, at = '/') {
  return render(
    <MemoryRouter initialEntries={[at]}>
      <AuthProvider>
        <Routes>{routes}</Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

// What axios throws when the server answers with an error status
export function apiError(status, message) {
  const err = new Error(message);
  err.response = { status, data: { message } };
  return err;
}

export function logInAs(user) {
  localStorage.setItem('cinema.token', 'test-token');
  localStorage.setItem('cinema.user', JSON.stringify(user));
}
