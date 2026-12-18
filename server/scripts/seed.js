// Fills the database with demo data for development and the video demo.
// WARNING: deletes all movies, halls, showtimes, bookings and seat holds first.
// Usage: npm run seed -- --yes
require('dotenv').config();
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const User = require('../src/models/User');
const Movie = require('../src/models/Movie');
const Hall = require('../src/models/Hall');
const Showtime = require('../src/models/Showtime');
const Booking = require('../src/models/Booking');
const SeatHold = require('../src/models/SeatHold');

const CLEANING_MINUTES = 15;
const DAYS = 7;
const UTC_OFFSET = process.env.CINEMA_UTC_OFFSET || '+05:30';

// Invented films for the demo (no real titles or posters)
const MOVIES = [
  { title: 'The Last Monsoon', genres: ['Drama'], durationMins: 128, description: 'A tea estate family faces the storm of the century.' },
  { title: 'Ocean of Stars', genres: ['Sci-Fi', 'Adventure'], durationMins: 146, description: 'A rescue mission at the edge of the solar system.' },
  { title: 'Galle Fort Mystery', genres: ['Thriller', 'Mystery'], durationMins: 112, description: 'A missing painting and a fort full of secrets.' },
  { title: 'Little Tusker', genres: ['Family', 'Animation'], durationMins: 95, description: 'A baby elephant finds its way back to the herd.' },
  { title: 'Lanka Express', genres: ['Action', 'Comedy'], durationMins: 121, description: 'One train, one stolen gem, and far too many passengers.' },
];

const HALLS = [
  { name: 'Hall 1', rows: 8, seatsPerRow: 12, blockedSeats: ['A1', 'A12'] },
  { name: 'Hall 2', rows: 6, seatsPerRow: 10, blockedSeats: [] },
  { name: 'Premium Hall', rows: 4, seatsPerRow: 8, blockedSeats: ['D4', 'D5'] },
];

// Each hall shows three films a day at these local times
const SLOTS = ['10:00', '14:00', '18:30'];
const PRICES = { 'Hall 1': 1500, 'Hall 2': 1200, 'Premium Hall': 2500 };

function localDate(daysFromToday) {
  const d = new Date(Date.now() + daysFromToday * 24 * 60 * 60 * 1000);
  // Date in Sri Lanka time, as YYYY-MM-DD
  return new Date(d.getTime() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

async function upsertUser({ name, email, password, role }) {
  const passwordHash = await bcrypt.hash(password, 10);
  return User.findOneAndUpdate(
    { email },
    { name, email, passwordHash, role, isActive: true },
    { upsert: true, returnDocument: 'after' }
  );
}

async function main() {
  if (!process.argv.includes('--yes')) {
    console.error('This deletes all movies, halls, showtimes and bookings. Run: npm run seed -- --yes');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected. Clearing old data...');
  await Promise.all([Booking.deleteMany(), SeatHold.deleteMany(), Showtime.deleteMany(), Hall.deleteMany(), Movie.deleteMany()]);

  const admin = await upsertUser({ name: 'Cinema Admin', email: 'admin@cinema.lk', password: 'Admin12345', role: 'admin' });
  const customer = await upsertUser({ name: 'Demo Customer', email: 'customer@cinema.lk', password: 'Customer123', role: 'customer' });

  const movies = await Movie.insertMany(MOVIES.map((m, i) => ({ ...m, releaseDate: localDate(-7 * (i + 1)) })));
  const halls = await Hall.insertMany(HALLS);

  const now = new Date();
  const showtimes = [];
  let pick = 0;
  for (let day = 0; day < DAYS; day += 1) {
    const date = localDate(day);
    for (const hall of halls) {
      for (const slot of SLOTS) {
        const movie = movies[pick % movies.length];
        pick += 1;
        const startTime = new Date(`${date}T${slot}:00${UTC_OFFSET}`);
        if (startTime <= now) continue; // skip shows that have already started today
        const endTime = new Date(startTime.getTime() + (movie.durationMins + CLEANING_MINUTES) * 60 * 1000);
        showtimes.push({ movie: movie._id, hall: hall._id, startTime, endTime, price: PRICES[hall.name] });
      }
    }
  }
  await Showtime.insertMany(showtimes);

  console.log(`Seeded ${movies.length} movies, ${halls.length} halls and ${showtimes.length} showtimes over ${DAYS} days.`);
  console.log(`Admin:    ${admin.email} / Admin12345`);
  console.log(`Customer: ${customer.email} / Customer123`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
