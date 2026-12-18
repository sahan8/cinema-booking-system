# cinema-booking-system

PUSL3120 Full-Stack Development – Cinema Booking System

A full-stack cinema booking system with live seat updates. Built with React, Node.js (Express + Socket.IO) and MongoDB, running in Docker.

## How to run

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/) and Git.

1. Clone the repository
   ```bash
   git clone https://github.com/sahan8/cinema-booking-system.git
   cd cinema-booking-system
   ```
2. Create the environment file
   ```bash
   cp .env.example .env
   ```
   On Windows PowerShell: `copy .env.example .env`
3. Start all three containers (frontend, backend, database)
   ```bash
   docker compose up --build
   ```
4. Open http://localhost:8080

To stop everything, press `Ctrl+C` and run `docker compose down`.

## Running locally without Docker

Start MongoDB, then in two terminals:

```bash
cd server
cp .env.example .env
npm install
npm run dev
```

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173

## Demo data

Fill the database with demo films, halls and a week of showtimes (this deletes existing films, halls, showtimes and bookings):

```bash
# without Docker (from the server folder)
npm run seed -- --yes

# with Docker (while docker compose is running)
docker compose exec server npm run seed -- --yes
```

Demo accounts created by the seed:

| Role | Email | Password |
|---|---|---|
| Admin | admin@cinema.lk | Admin12345 |
| Customer | customer@cinema.lk | Customer123 |

To make your own admin account instead: `npm run create-admin -- <email> <password> "<name>"`

## Tests

```bash
cd server
npm test
```
