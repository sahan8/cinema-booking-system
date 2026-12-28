const { expect } = require('@playwright/test');

// Accounts created by `npm run seed -- --yes`
const CUSTOMER = { email: 'customer@cinema.lk', password: 'Customer123', name: 'Demo Customer' };
const ADMIN = { email: 'admin@cinema.lk', password: 'Admin12345', name: 'Cinema Admin' };

async function logIn(page, { email, password, name }) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByText(`Hi, ${name}`)).toBeVisible();
}

// A brand-new customer, so tests never depend on each other's bookings
async function signUp(page, name) {
  const email = `${name.toLowerCase().replace(/\s+/g, '.')}.${Date.now()}@test.lk`;
  await page.goto('/register');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel(/^Password/).fill('password123');
  await page.getByLabel('Confirm password').fill('password123');
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page.getByText(`Hi, ${name}`)).toBeVisible();
  return email;
}

// The n-th showtime that starts at least an hour from now
async function upcomingShowtime(request, n = 0) {
  const res = await request.get('/api/showtimes');
  expect(res.ok()).toBeTruthy();
  const soon = Date.now() + 60 * 60 * 1000;
  const showtimes = (await res.json()).showtimes.filter((s) => new Date(s.startTime) > soon);
  expect(showtimes.length, 'run `npm run seed -- --yes` first').toBeGreaterThan(n);
  return showtimes[n];
}

// The first seat a page shows as available
async function freeSeat(page) {
  const seat = page.getByRole('button', { name: /^Seat [A-Z]\d+, available$/ }).first();
  const label = await seat.getAttribute('aria-label');
  return { seat, id: label.match(/Seat (\w+),/)[1] };
}

module.exports = { CUSTOMER, ADMIN, logIn, signUp, upcomingShowtime, freeSeat };
