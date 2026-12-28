// System test 3: staff manage the cinema and check tickets at the entrance
const { test, expect } = require('@playwright/test');
const { ADMIN, freeSeat, logIn, signUp, upcomingShowtime } = require('./helpers');

test('customers cannot open the admin area', async ({ page }) => {
  await signUp(page, 'Curious Customer');
  await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/$/);
});

test('an admin adds a movie and a showtime that customers can then see', async ({ page }) => {
  const title = `Test Film ${Date.now()}`;
  await logIn(page, ADMIN);
  await page.getByRole('link', { name: 'Admin' }).click();
  // the admin area's own tabs, not the Movies link in the site header
  const adminTabs = page.getByRole('navigation', { name: 'Admin sections' });

  await adminTabs.getByRole('link', { name: 'Movies' }).click();
  await expect(page.getByRole('heading', { name: 'Add a movie' })).toBeVisible();
  await page.getByLabel('Title').fill(title);
  await page.getByLabel(/Genres/).fill('Documentary');
  await page.getByLabel('Length in minutes').fill('90');
  await page.getByRole('button', { name: 'Add movie' }).click();
  await expect(page.getByText('Movie added')).toBeVisible();
  await expect(page.getByRole('cell', { name: title })).toBeVisible();

  // A late-night show 8–27 days ahead (past the seeded week), so repeated runs rarely collide
  const daysAhead = 8 + (Math.floor(Date.now() / 1000) % 20);
  const day = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  // (a dropdown's name also contains its options, so match the start of the name)
  await adminTabs.getByRole('link', { name: 'Showtimes' }).click();
  await expect(page.getByRole('heading', { name: 'Add a showtime' })).toBeVisible();
  await page.getByRole('combobox', { name: /^Movie/ }).selectOption({ label: title });
  await page.getByRole('combobox', { name: /^Hall/ }).selectOption({ index: 1 });
  await page.getByLabel(/^Date/).fill(day);
  await page.getByLabel('Start time').fill('23:00');
  await page.getByLabel('Price (LKR)').fill('900');
  await page.getByRole('button', { name: 'Add showtime' }).click();
  await expect(page.getByText('Showtime added')).toBeVisible();

  // Adding the same slot again is refused because the hall is busy
  await page.getByRole('combobox', { name: /^Movie/ }).selectOption({ label: title });
  await page.getByRole('combobox', { name: /^Hall/ }).selectOption({ index: 1 });
  await page.getByLabel(/^Date/).fill(day);
  await page.getByLabel('Start time').fill('23:30');
  await page.getByLabel('Price (LKR)').fill('900');
  await page.getByRole('button', { name: 'Add showtime' }).click();
  await expect(page.getByRole('status')).toContainText('already has a showtime at that time');

  // The new film is on the customer home page
  await page.goto('/');
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
});

test('staff can let a ticket in once, and a second scan is refused', async ({ browser, request }) => {
  const showtime = await upcomingShowtime(request, 2);

  // A customer books a seat
  const customer = await (await browser.newContext()).newPage();
  await signUp(customer, 'Ticket Holder');
  await customer.goto(`/showtimes/${showtime._id}`);
  const { seat } = await freeSeat(customer);
  await seat.click();
  await customer.getByRole('button', { name: 'Continue' }).click();
  await customer.getByRole('button', { name: /^Pay LKR/ }).click();
  const code = (await customer.locator('.ticket-code').textContent()).trim();

  // Staff scan it at the entrance
  const staff = await (await browser.newContext()).newPage();
  await logIn(staff, ADMIN);
  await staff.goto('/admin/tickets');
  await staff.getByLabel('Ticket code').fill(code.toLowerCase());
  await staff.getByLabel('Ticket code').press('Enter');
  await expect(staff.getByRole('status')).toContainText('Valid ticket');

  await staff.getByLabel('Ticket code').fill(code);
  await staff.getByLabel('Ticket code').press('Enter');
  await expect(staff.getByRole('status')).toContainText('Ticket already used');

  await staff.getByLabel('Ticket code').fill('0000000000');
  await staff.getByLabel('Ticket code').press('Enter');
  await expect(staff.getByRole('alert')).toContainText('Ticket not found');
});
