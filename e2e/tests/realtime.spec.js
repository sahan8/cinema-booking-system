// System test 2: two customers on the same seat map see each other's changes live
const { test, expect } = require('@playwright/test');
const { freeSeat, signUp, upcomingShowtime } = require('./helpers');

test('seat holds and releases appear for other customers without a refresh', async ({ browser, request }) => {
  const showtime = await upcomingShowtime(request, 1);

  // Two separate browsers = two different people
  const amalContext = await browser.newContext();
  const nimalContext = await browser.newContext();
  const amal = await amalContext.newPage();
  const nimal = await nimalContext.newPage();
  await signUp(amal, 'Amal Live');
  await signUp(nimal, 'Nimal Live');

  await amal.goto(`/showtimes/${showtime._id}`);
  await nimal.goto(`/showtimes/${showtime._id}`);
  const { seat, id } = await freeSeat(amal);
  await expect(nimal.getByRole('button', { name: `Seat ${id}, available` })).toBeVisible();

  // Amal holds a seat → Nimal sees it held, and cannot click it
  await seat.click();
  await expect(amal.getByRole('button', { name: `Seat ${id}, held by you` })).toBeVisible();
  const forNimal = nimal.getByRole('button', { name: `Seat ${id}, held by someone else` });
  await expect(forNimal).toBeVisible();
  await expect(forNimal).toBeDisabled();

  // Amal changes her mind → the seat comes back for Nimal
  await amal.getByRole('button', { name: `Seat ${id}, held by you` }).click();
  await expect(nimal.getByRole('button', { name: `Seat ${id}, available` })).toBeEnabled();

  // Nimal takes it and books it → Amal sees it booked
  await nimal.getByRole('button', { name: `Seat ${id}, available` }).click();
  await nimal.getByRole('button', { name: 'Continue' }).click();
  await nimal.getByRole('button', { name: /^Pay LKR/ }).click();
  await expect(nimal.getByText('Booking confirmed!')).toBeVisible();
  await expect(amal.getByRole('button', { name: `Seat ${id}, already booked` })).toBeVisible();

  await amalContext.close();
  await nimalContext.close();
});
