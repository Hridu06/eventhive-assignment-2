# EventHive - Assignment 2

An Event & Ticket Booking backend: community events, ticket reservations with seat-count inventory, and role-based event organization.

## Technologies

- Node.js (22.x / 24.x) + TypeScript (strict mode)
- Express.js 5 (modular, layered: route → controller → service)
- PostgreSQL with the native `pg` Pool driver (raw, parameterized SQL — no ORM)
- JWT (`jsonwebtoken`) authentication, `bcrypt` password hashing
- Zod request validation via a custom middleware
- Centralized error handling with a custom `AppError` class

## Setup

```bash
npm install
cp .env.example .env   # then fill in your values
npm run dev            # development (tsx watch)

npm run build          # compile to dist/
npm start              # run compiled build
```

### Environment variables

| Variable         | Example                                                     |
| ---------------- | ----------------------------------------------------------- |
| `PORT`           | `5000`                                                      |
| `DATABASE_URL`   | `postgresql://postgres:password@localhost:5432/eventhive_db` |
| `JWT_SECRET`     | `your_secret_key`                                           |
| `JWT_EXPIRES_IN` | `7d`                                                        |

Tables (`users`, `events`, `bookings`), constraints and `updated_at` triggers are created automatically on server start.

## API Endpoints

Base URL: `/api/v1`

| #  | Method | Endpoint                 | Access                         |
| -- | ------ | ------------------------ | ------------------------------ |
| 1  | POST   | `/auth/signup`           | Public                         |
| 2  | POST   | `/auth/login`            | Public                         |
| 3  | POST   | `/events`                | Organizer                      |
| 4  | GET    | `/events?search=`        | Public                         |
| 5  | GET    | `/events/:id`            | Public                         |
| 6  | PATCH  | `/events/:id`            | Event owner (organizer)        |
| 7  | DELETE | `/events/:id`            | Event owner (organizer)        |
| 8  | POST   | `/bookings`              | Attendee / Organizer           |
| 9  | GET    | `/bookings`              | Any authenticated user         |
| 10 | PATCH  | `/bookings/:id/cancel`   | Booking owner                  |

Protected endpoints accept `Authorization: Bearer <token>` or `Authorization: <token>`.

## Project Structure

```
src/
├── app.ts / server.ts
├── config/        # env, db pool + schema init, transaction helper
├── middleware/    # auth, validate, error
├── types/         # Express Request augmentation (req.user)
├── utils/         # AppError, sendResponse, shared validation
└── modules/
    ├── auth/      # route, controller, service, validation
    ├── event/
    └── booking/
```

## Business Rules (highlights)

- `available_seats` starts equal to `total_seats`; on update it becomes `new_total_seats - confirmed tickets sold` (400 if negative).
- Bookings run in a transaction with a row lock (`SELECT ... FOR UPDATE`) to prevent overselling.
- `total_price = event.price * tickets_booked`, computed with PostgreSQL `NUMERIC`.
- Organizers cannot book their own events (403); past events cannot be booked or cancelled (400).
- Events with confirmed bookings cannot be deleted (400); cancelled bookings are cascade-deleted with their event.
