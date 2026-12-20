# IMovies — Movie Ticket Booking App

A full-stack movie ticket booking platform built with **React + Vite + Framer Motion** on the frontend and **Express + MongoDB + JWT** on the backend.

## Features

- **Browse & Search:** 18+ trending & featured films with live search, genre filters, 3D tilt poster cards, animated curtain reveal, featured spotlight hero, and perforated filmstrip marquee.
- **Delhi & Noida Theatres + Google Maps:** 12 cinema venues across **Delhi** and **Noida** with full street addresses, city/area filters, upcoming showtimes, interactive embedded **Google Maps**, and direct directions links (dedicated `/theatres` page and inline map toggle on every movie's showtimes).
- **Real-Time Seat Booking & QR Tickets:** Interactive hall seat map with **atomic MongoDB seat locking** to prevent double bookings, payment simulation with rollback on failure, digital ticket stubs with **signed HMAC-SHA256 QR codes** (`IMV-XXXX-XXXX`), copyable QR payload, and cancellation up to 2 hours before showtime (blocked after gate check-in).
- **QR Ticket Verification (Gate Check-In):** Admins can verify tickets via the **Verify ticket** tab in `/admin` by scanning with the live camera (`BarcodeDetector`), pasting the QR payload, or typing the ticket code. Tampered signatures, cancelled bookings, and duplicate check-ins are automatically blocked with atomic database updates.
- **Accounts, Watchlist & Reviews:** JWT authentication with `bcrypt` password hashing, favorites/watchlist toggle, and star ratings with written reviews.
- **Admin Dashboard (`/admin`):** Role-protected management panel for overview stats, revenue-by-movie breakdown, CSV report exports, CRUD for movies/theatres (with address & lat/lng)/shows (with live occupancy bars), booking management & seat-releasing cancellation, user role management, and review moderation.

## Tech Stack

- **Frontend:** React 18, Vite 5, React Router 6, Framer Motion, Axios
- **Backend:** Node.js, Express 4, MongoDB, Mongoose 8, JWT, bcryptjs, CORS
- **Maps:** Google Maps embed & directions URLs (no API key required)

## Quick Start

### 1. Prerequisites
- Node.js (v18+ recommended)
- MongoDB running locally (e.g. Docker: `docker run -d --name imovies-mongo -p 27017:27017 mongo:7`) or a MongoDB Atlas URI

### 2. Backend
```bash
cd backend
cp .env.example .env      # set MONGO_URI, JWT_SECRET, CLIENT_URL
npm install
npm run seed              # seeds users, initial movies, Delhi & Noida theatres, and shows
npm run seed:movies       # (optional) adds 12 trending Delhi/Noida blockbusters + shows
npm run dev               # http://localhost:5000
```

### 3. Frontend (new terminal)
```bash
cd frontend
cp .env.example .env      # VITE_API_URL=http://localhost:5000/api
npm install
npm run dev               # http://localhost:5173
```

### Seed Logins
- **Demo user:** `demo@imovies.dev` / `demo123`
- **Admin:** `admin@imovies.dev` / `admin123` (redirects to `/admin`)

## How Double Booking Is Prevented

`POST /api/bookings` claims seats using a single atomic MongoDB `updateOne` matching `{ _id: showId, bookedSeats: { $nin: seats } }`. Payment runs only after the claim succeeds; if payment or booking creation fails, the claimed seats are immediately released with `$pull`.

## API Overview

| Route | Auth | Purpose |
|---|---|---|
| `GET /api/health` | — | Health check |
| `POST /api/auth/register`, `/login`; `GET /me` | — / token | Accounts & JWT auth |
| `GET /api/movies?q=&genre=`, `/:id` | — | Browse movies with average rating |
| `GET /api/theatres` | — | Delhi & Noida theatres with addresses & coordinates |
| `GET /api/shows?movie=`, `/:id` | — | Showtimes and seat map |
| `POST /api/bookings`; `GET /mine`; `PATCH /:id/cancel` | user | Book, list, cancel (up to 2h before) |
| `GET/POST /api/reviews/movie/:id` | POST needs login | Movie reviews & ratings |
| `GET /api/favorites`; `POST /:movieId` | user | Toggle favorite/watchlist |
| `GET /api/admin/stats` | admin | Dashboard KPIs & revenue by movie |
| `GET/POST/PUT/DELETE /api/admin/movies` | admin | Movie CRUD (delete cascades shows) |
| `GET/POST/PUT/DELETE /api/admin/theatres` | admin | Theatre CRUD with address & map coords |
| `GET/POST/PUT/DELETE /api/admin/shows` | admin | Show CRUD & seat occupancy |
| `GET /api/admin/bookings`; `PATCH /:id/cancel` | admin | View all bookings & cancel with seat release |
| `POST /api/admin/verify` | admin | Verify signed QR payload / ticket code & atomic gate check-in |
| `GET /api/admin/users`; `PATCH /:id/role` | admin | View users & manage roles |
| `GET/DELETE /api/admin/reviews` | admin | Review moderation |

## Project Structure

```text
imovies/
├── backend/
│   ├── middlewares/       # JWT auth & adminOnly guard
│   ├── models/            # User, Movie, Theatre, Show, Booking, Review, Favorite
│   ├── routes/            # REST API routes including adminRoutes.js
│   ├── utils/             # seed.js, delhiNoidaTheatres.js, seedTheatres.js, seedMovies.js
│   └── server.js
└── frontend/
    └── src/
        ├── components/    # Navbar, Poster, 3D MovieCard, CinemaAtmosphere, map helpers
        ├── pages/         # Home, Movie, Theatres, Seats, Bookings, Auth, Admin
        ├── App.jsx
        ├── AuthContext.jsx
        └── styles.css
```

## Deployment

- **Database:** MongoDB Atlas
- **Backend:** Render / Railway (set `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`)
- **Frontend:** Vercel / Netlify (set `VITE_API_URL` to your deployed backend `/api` URL)

## Notes for Security

- Never commit `.env` files (already ignored by `.gitignore`).
- Use a strong random `JWT_SECRET` in production.
- Payment integration is simulated for local/demo use; swap `backend/utils/payment.js` for Razorpay/Stripe in production.
