import { pool } from "../../config/db";
import { withTransaction } from "../../config/transaction";
import AppError from "../../utils/AppError";
import { CreateEventInput, UpdateEventInput } from "./event.validation";

export interface EventRow {
  id: number;
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  available_seats: number;
  price: string;
  organizer_id: number;
  created_at: Date;
  updated_at: Date;
}

const EVENT_COLUMNS = `id, title, description, category, date, location,
  total_seats, available_seats, price, organizer_id, created_at, updated_at`;

// Fixed whitelist: only these column names can ever appear in the UPDATE SET clause
const UPDATABLE_FIELDS = [
  "title",
  "description",
  "category",
  "date",
  "location",
  "total_seats",
  "price",
] as const;

const createEvent = async (payload: CreateEventInput, organizerId: number) => {
  const { title, description, category, date, location, total_seats, price } = payload;

  const result = await pool.query<EventRow>(
    `INSERT INTO events
       (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING ${EVENT_COLUMNS}`,
    [title, description, category, date, location, total_seats, price, organizerId]
  );

  return result.rows[0];
};

// Escape LIKE wildcards so user input is matched literally
const escapeLike = (value: string): string => value.replace(/[\\%_]/g, (ch) => `\\${ch}`);

const getAllEvents = async (search?: string) => {
  const term = search?.trim();

  if (term) {
    const result = await pool.query<EventRow>(
      `SELECT ${EVENT_COLUMNS} FROM events
       WHERE title ILIKE $1 OR description ILIKE $1
       ORDER BY created_at DESC, id DESC`,
      [`%${escapeLike(term)}%`]
    );
    return result.rows;
  }

  const result = await pool.query<EventRow>(
    `SELECT ${EVENT_COLUMNS} FROM events ORDER BY created_at DESC, id DESC`
  );
  return result.rows;
};

interface EventWithOrganizerRow extends EventRow {
  organizer_name: string;
  organizer_email: string;
}

const getEventById = async (id: number) => {
  const result = await pool.query<EventWithOrganizerRow>(
    `SELECT e.id, e.title, e.description, e.category, e.date, e.location,
            e.total_seats, e.available_seats, e.price, e.organizer_id,
            e.created_at, e.updated_at,
            u.name AS organizer_name, u.email AS organizer_email
     FROM events e
     JOIN users u ON u.id = e.organizer_id
     WHERE e.id = $1`,
    [id]
  );

  const row = result.rows[0];

  if (!row) {
    throw new AppError(404, "Event not found");
  }

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    date: row.date,
    location: row.location,
    total_seats: row.total_seats,
    available_seats: row.available_seats,
    price: row.price,
    organizer_id: row.organizer_id,
    organizer: {
      id: row.organizer_id,
      name: row.organizer_name,
      email: row.organizer_email,
    },
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
};

const updateEvent = async (id: number, payload: UpdateEventInput, userId: number) =>
  withTransaction(async (client) => {
    const found = await client.query<EventRow>(
      `SELECT ${EVENT_COLUMNS} FROM events WHERE id = $1 FOR UPDATE`,
      [id]
    );
    const event = found.rows[0];

    if (!event) {
      throw new AppError(404, "Event not found");
    }

    if (event.organizer_id !== userId) {
      throw new AppError(403, "Forbidden: you can only update your own events");
    }

    const setClauses: string[] = [];
    const values: unknown[] = [];

    for (const field of UPDATABLE_FIELDS) {
      const value = payload[field];
      if (value === undefined) continue;

      values.push(value);
      setClauses.push(`${field} = $${values.length}`);
    }

    if (payload.total_seats !== undefined) {
      const sold = await client.query<{ sold: number }>(
        `SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
         FROM bookings
         WHERE event_id = $1 AND status = 'confirmed'`,
        [id]
      );

      const soldTickets = sold.rows[0].sold;
      const availableSeats = payload.total_seats - soldTickets;

      if (availableSeats < 0) {
        throw new AppError(
          400,
          `total_seats cannot be lower than tickets already sold (${soldTickets})`
        );
      }

      values.push(availableSeats);
      setClauses.push(`available_seats = $${values.length}`);
    }

    values.push(id);

    const updated = await client.query<EventRow>(
      `UPDATE events SET ${setClauses.join(", ")}
       WHERE id = $${values.length}
       RETURNING ${EVENT_COLUMNS}`,
      values
    );

    return updated.rows[0];
  });

const deleteEvent = async (id: number, userId: number) =>
  withTransaction(async (client) => {
    const found = await client.query<Pick<EventRow, "id" | "organizer_id">>(
      "SELECT id, organizer_id FROM events WHERE id = $1 FOR UPDATE",
      [id]
    );
    const event = found.rows[0];

    if (!event) {
      throw new AppError(404, "Event not found");
    }

    if (event.organizer_id !== userId) {
      throw new AppError(403, "Forbidden: you can only delete your own events");
    }

    const confirmed = await client.query(
      "SELECT 1 FROM bookings WHERE event_id = $1 AND status = 'confirmed' LIMIT 1",
      [id]
    );

    if (confirmed.rowCount) {
      throw new AppError(400, "Event cannot be deleted because it has confirmed bookings");
    }

    // Cancelled bookings are removed automatically (ON DELETE CASCADE)
    await client.query("DELETE FROM events WHERE id = $1", [id]);
  });

export const eventService = {
  createEvent,
  getAllEvents,
  getEventById,
  updateEvent,
  deleteEvent,
};
