# EventHive

EventHive is a backend API for an event and ticket booking platform. Organizers can create and manage events, and users can browse events, book tickets and cancel their bookings. It is built with Node.js, Express, TypeScript and PostgreSQL (using raw SQL with the `pg` driver).

## Links

- Live API: https://eventhive-assignment-2-hymt.onrender.com
- GitHub Repo: https://github.com/Hridu06/eventhive-assignment-2
- Interview Video: _Add video link here_

## Setup

1. Clone the repo and install packages:

```bash
git clone https://github.com/Hridu06/eventhive-assignment-2.git
cd eventhive-assignment-2
npm install
```

2. Create a `.env` file in the root folder (see `.env.example`):

```env
PORT=5000
DATABASE_URL=postgresql://postgres:password@localhost:5432/eventhive_db
JWT_SECRET=your_secret_key
JWT_EXPIRES_IN=7d
```

3. Run the project:

```bash
npm run dev
```

For production, run `npm run build` and then `npm start`.

The database tables are created automatically when the server starts.

## API Endpoints

Base URL: `/api/v1`

For protected routes, send the token in the `Authorization` header as `Bearer <token>` or just `<token>`.

| Method | Endpoint | Access |
| --- | --- | --- |
| POST | `/api/v1/auth/signup` | Public |
| POST | `/api/v1/auth/login` | Public |
| POST | `/api/v1/events` | Organizer |
| GET | `/api/v1/events` | Public |
| GET | `/api/v1/events/:id` | Public |
| PATCH | `/api/v1/events/:id` | Organizer (own event) |
| DELETE | `/api/v1/events/:id` | Organizer (own event) |
| POST | `/api/v1/bookings` | Attendee or Organizer |
| GET | `/api/v1/bookings` | Logged in user |
| PATCH | `/api/v1/bookings/:id/cancel` | Booking owner |

### 1. Signup

`POST /api/v1/auth/signup`

`role` is optional. If it is not given, the user becomes an `attendee`.

Request:

```json
{
  "name": "Sarah Connor",
  "email": "sarah@eventhive.com",
  "password": "securePassword123",
  "role": "organizer"
}
```

Response (201):

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "id": 1,
    "name": "Sarah Connor",
    "email": "sarah@eventhive.com",
    "role": "organizer",
    "created_at": "2026-11-15T09:00:00.000Z",
    "updated_at": "2026-11-15T09:00:00.000Z"
  }
}
```

Errors: 400 (validation failed), 409 (email already registered)

### 2. Login

`POST /api/v1/auth/login`

Request:

```json
{
  "email": "sarah@eventhive.com",
  "password": "securePassword123"
}
```

Response (200):

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@eventhive.com",
      "role": "organizer"
    }
  }
}
```

Errors: 400 (validation failed), 401 (invalid email or password)

### 3. Create Event

`POST /api/v1/events` (organizer only)

Request:

```json
{
  "title": "TypeScript Advanced Architecture",
  "description": "Deep dive into enterprise TS patterns and modular design.",
  "category": "tech",
  "date": "2026-12-10T10:00:00.000Z",
  "location": "Dhaka Tech Hub",
  "total_seats": 50,
  "price": 1500.00
}
```

Response (201):

```json
{
  "success": true,
  "message": "Event created successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```

Errors: 400 (validation failed), 401 (no token or invalid token), 403 (not an organizer)

### 4. Get All Events

`GET /api/v1/events`

You can search by title or description with `?search=`, for example `GET /api/v1/events?search=TypeScript`. Newest events come first.

Response (200):

```json
{
  "success": true,
  "message": "Events retrieved successfully",
  "data": [
    {
      "id": 1,
      "title": "TypeScript Advanced Architecture",
      "description": "Deep dive into enterprise TS patterns and modular design.",
      "category": "tech",
      "date": "2026-12-10T10:00:00.000Z",
      "location": "Dhaka Tech Hub",
      "total_seats": 50,
      "available_seats": 50,
      "price": "1500.00",
      "organizer_id": 1,
      "created_at": "2026-11-15T10:30:00.000Z",
      "updated_at": "2026-11-15T10:30:00.000Z"
    }
  ]
}
```

If nothing is found, `data` is an empty array.

### 5. Get Single Event

`GET /api/v1/events/:id`

Response (200):

```json
{
  "success": true,
  "message": "Event retrieved successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "organizer": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@eventhive.com"
    },
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```

Errors: 400 (invalid id), 404 (event not found)

### 6. Update Event

`PATCH /api/v1/events/:id` (only the organizer who created the event)

You can send any of these fields: `title`, `description`, `category`, `date`, `location`, `total_seats`, `price`. At least one field is required.

If `total_seats` is changed, `available_seats` becomes the new total minus the tickets already sold. If the new total is less than the sold tickets, it returns 400.

Request:

```json
{
  "title": "TypeScript Masterclass",
  "total_seats": 60
}
```

Response (200):

```json
{
  "success": true,
  "message": "Event updated successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Masterclass",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 60,
    "available_seats": 60,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T11:00:00.000Z"
  }
}
```

Errors: 400 (validation failed, empty body, or total_seats less than sold tickets), 401, 403 (not the owner), 404 (event not found)

### 7. Delete Event

`DELETE /api/v1/events/:id` (only the organizer who created the event)

An event that has confirmed bookings cannot be deleted.

Response (200):

```json
{
  "success": true,
  "message": "Event deleted successfully",
  "data": null
}
```

Errors: 400 (event has confirmed bookings), 401, 403 (not the owner), 404 (event not found)

### 8. Book Tickets

`POST /api/v1/bookings`

The total price is calculated as event price × tickets. Organizers cannot book their own events.

Request:

```json
{
  "event_id": 1,
  "tickets_booked": 2
}
```

Response (201):

```json
{
  "success": true,
  "message": "Tickets booked successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "confirmed",
    "created_at": "2026-11-15T11:15:00.000Z",
    "updated_at": "2026-11-15T11:15:00.000Z"
  }
}
```

Errors: 400 (validation failed, not enough seats, or event already passed), 401, 403 (organizer booking own event), 404 (event not found)

### 9. Get My Bookings

`GET /api/v1/bookings`

Returns only the logged in user's bookings, newest first.

Response (200):

```json
{
  "success": true,
  "message": "Bookings retrieved successfully",
  "data": [
    {
      "id": 1,
      "event": {
        "id": 1,
        "title": "TypeScript Masterclass",
        "date": "2026-12-10T10:00:00.000Z",
        "location": "Dhaka Tech Hub"
      },
      "tickets_booked": 2,
      "total_price": "3000.00",
      "status": "confirmed",
      "created_at": "2026-11-15T11:15:00.000Z"
    }
  ]
}
```

Errors: 401 (no token or invalid token)

### 10. Cancel Booking

`PATCH /api/v1/bookings/:id/cancel` (only the user who made the booking)

After cancelling, the tickets are added back to the event's available seats.

Response (200):

```json
{
  "success": true,
  "message": "Booking cancelled successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "cancelled",
    "created_at": "2026-11-15T11:15:00.000Z",
    "updated_at": "2026-11-15T12:00:00.000Z"
  }
}
```

Errors: 400 (invalid id or event already passed), 401, 403 (booking belongs to another user), 404 (booking not found), 409 (already cancelled)
