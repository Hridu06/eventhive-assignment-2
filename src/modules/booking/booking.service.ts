import { pool } from "../../config/db";
import { withTransaction } from "../../config/transaction";
import AppError from "../../utils/AppError";
import { CreateBookingInput } from "./booking.validation";

interface BookingRow {
  id: number;
  event_id: number;
  attendee_id: number;
  tickets_booked: number;
  total_price: string;
  status: "confirmed" | "cancelled";
  created_at: Date;
  updated_at: Date;
}

interface EventLockRow {
  id: number;
  organizer_id: number;
  date: Date;
  available_seats: number;
  price: string;
}

const BOOKING_COLUMNS = `id, event_id, attendee_id, tickets_booked, total_price,
  status, created_at, updated_at`;

const hasStarted = (date: Date): boolean => date.getTime() <= Date.now();

const createBooking = async (payload: CreateBookingInput, userId: number) =>
  withTransaction(async (client) => {
    const { event_id, tickets_booked } = payload;

    // Lock the event row so concurrent bookings cannot oversell seats
    const found = await client.query<EventLockRow>(
      `SELECT id, organizer_id, date, available_seats, price
       FROM events WHERE id = $1 FOR UPDATE`,
      [event_id]
    );
    const event = found.rows[0];

    if (!event) {
      throw new AppError(404, "Event not found");
    }

    if (event.organizer_id === userId) {
      throw new AppError(403, "Forbidden: organizers cannot book their own events");
    }

    if (hasStarted(event.date)) {
      throw new AppError(400, "Cannot book tickets for an event that has already passed");
    }

    if (event.available_seats < tickets_booked) {
      throw new AppError(400, "Insufficient available seats for this event");
    }

    await client.query(
      "UPDATE events SET available_seats = available_seats - $1 WHERE id = $2",
      [tickets_booked, event_id]
    );

    // total_price = price * tickets_booked, calculated with NUMERIC precision
    const inserted = await client.query<BookingRow>(
      `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price)
       VALUES ($1, $2, $3, $4::numeric * $5::integer)
       RETURNING ${BOOKING_COLUMNS}`,
      [event_id, userId, tickets_booked, event.price, tickets_booked]
    );

    return inserted.rows[0];
  });

interface UserBookingRow {
  id: number;
  tickets_booked: number;
  total_price: string;
  status: "confirmed" | "cancelled";
  created_at: Date;
  event_id: number;
  event_title: string;
  event_date: Date;
  event_location: string;
}

const getUserBookings = async (userId: number) => {
  const result = await pool.query<UserBookingRow>(
    `SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
            e.id AS event_id, e.title AS event_title,
            e.date AS event_date, e.location AS event_location
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC, b.id DESC`,
    [userId]
  );

  return result.rows.map((row) => ({
    id: row.id,
    event: {
      id: row.event_id,
      title: row.event_title,
      date: row.event_date,
      location: row.event_location,
    },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at,
  }));
};

const cancelBooking = async (bookingId: number, userId: number) =>
  withTransaction(async (client) => {
    const found = await client.query<BookingRow>(
      `SELECT ${BOOKING_COLUMNS} FROM bookings WHERE id = $1 FOR UPDATE`,
      [bookingId]
    );
    const booking = found.rows[0];

    if (!booking) {
      throw new AppError(404, "Booking not found");
    }

    if (booking.attendee_id !== userId) {
      throw new AppError(403, "Forbidden: this booking belongs to another user");
    }

    if (booking.status === "cancelled") {
      throw new AppError(409, "Booking is already cancelled");
    }

    const eventResult = await client.query<Pick<EventLockRow, "id" | "date">>(
      "SELECT id, date FROM events WHERE id = $1 FOR UPDATE",
      [booking.event_id]
    );
    const event = eventResult.rows[0];

    if (!event) {
      throw new AppError(404, "Event not found");
    }

    if (hasStarted(event.date)) {
      throw new AppError(400, "Cannot cancel a booking after the event has started");
    }

    const updated = await client.query<BookingRow>(
      `UPDATE bookings SET status = 'cancelled'
       WHERE id = $1
       RETURNING ${BOOKING_COLUMNS}`,
      [bookingId]
    );

    await client.query(
      "UPDATE events SET available_seats = available_seats + $1 WHERE id = $2",
      [booking.tickets_booked, booking.event_id]
    );

    return updated.rows[0];
  });

export const bookingService = { createBooking, getUserBookings, cancelBooking };
