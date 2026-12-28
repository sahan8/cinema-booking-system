// System test 1: a customer books seats from start to finish and can cancel
const { test, expect } = require('@playwright/test');
const { freeSeat, signUp } = require('./helpers');

test('a customer finds a movie, books two seats and gets a QR ticket', async ({ page }) => {
  await signUp(page, 'Booking Tester');

  // Browse: home page → movie → first showtime
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Now showing' })).toBeVisible();
  await page.locator('.movie-card').first().click();
  await expect(page.getByRole('heading', { name: 'Showtimes' })).toBeVisible();
  const title = await page.getByRole('heading', { level: 1 }).textContent();
  await page.locator('.showtime').last().click();

  // Seats: hold two
  await expect(page.getByRole('heading', { name: 'Choose your seats' })).toBeVisible();
  const first = await freeSeat(page);
  await first.seat.click();
  await expect(page.getByRole('button', { name: `Seat ${first.id}, held by you` })).toBeVisible();
  const second = await freeSeat(page);
  await second.seat.click();
  await expect(page.getByRole('button', { name: `Seat ${second.id}, held by you` })).toBeVisible();
  await expect(page.getByText(/Seats held for [45]:\d\d/)).toBeVisible();

  // Checkout and pay (mock payment)
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible();
  await expect(page.getByText(`${first.id}, ${second.id}`)).toBeVisible();
  await page.getByRole('button', { name: /^Pay LKR/ }).click();

  // Ticket with QR code
  await expect(page.getByText('Booking confirmed!')).toBeVisible();
  await expect(page.getByRole('img', { name: /QR code for ticket/ })).toBeVisible();
  const code = (await page.locator('.ticket-code').textContent()).trim();
  expect(code).toMatch(/^[0-9A-F]{10}$/);

  // It appears in My bookings as upcoming
  await page.getByRole('link', { name: 'My bookings' }).first().click();
  const row = page.locator('.booking-row', { hasText: title });
  await expect(row).toContainText('Upcoming');
  await expect(row).toContainText(`${first.id}, ${second.id}`);

  // Cancel it: the ticket is no longer valid
  await row.click();
  await page.getByRole('button', { name: 'Cancel booking' }).click();
  await page.getByRole('button', { name: 'Yes, cancel' }).click();
  await expect(page.getByText('No longer valid')).toBeVisible();
  await page.getByRole('link', { name: 'My bookings' }).first().click();
  await expect(page.locator('.booking-row', { hasText: title })).toContainText('Cancelled');
});

test('a guest can look at seats but must log in to choose one', async ({ page, request }) => {
  const res = await request.get('/api/showtimes');
  const [showtime] = (await res.json()).showtimes;
  await page.goto(`/showtimes/${showtime._id}`);
  await expect(page.getByText(/You can look around/)).toBeVisible();
  const { seat } = await freeSeat(page);
  await seat.click();
  await expect(page).toHaveURL(/\/login$/);
});
