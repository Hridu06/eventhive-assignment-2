import { Pool } from "pg";
import { env } from "./env";

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
});

// Database connection test
export const connectDB = async (): Promise<void> => {
  await pool.query("SELECT 1");

  console.log("PostgreSQL Database connected successfully");
};

// Database table initialization
export const initDB = async (): Promise<void> => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // 1. Users Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'attendee'
          CHECK (role IN ('attendee', 'organizer')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    // 2. Events Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS events (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        category TEXT NOT NULL,
        date TIMESTAMPTZ NOT NULL,
        location TEXT NOT NULL,
        total_seats INTEGER NOT NULL
          CHECK (total_seats > 0),
        available_seats INTEGER NOT NULL
          CHECK (
            available_seats >= 0
            AND available_seats <= total_seats
          ),
        price NUMERIC(12, 2) NOT NULL
          CHECK (price >= 0),
        organizer_id INTEGER NOT NULL
          REFERENCES users(id),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    // 3. Bookings Table
    await client.query(`
      CREATE TABLE IF NOT EXISTS bookings (
        id SERIAL PRIMARY KEY,
        event_id INTEGER NOT NULL
          REFERENCES events(id) ON DELETE CASCADE,
        attendee_id INTEGER NOT NULL
          REFERENCES users(id),
        tickets_booked INTEGER NOT NULL
          CHECK (tickets_booked > 0),
        total_price NUMERIC(20, 2) NOT NULL
          CHECK (total_price >= 0),
        status VARCHAR(20) NOT NULL DEFAULT 'confirmed'
          CHECK (status IN ('confirmed', 'cancelled')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    // Automatically update the updated_at field
    await client.query(`
      CREATE OR REPLACE FUNCTION eventhive_set_updated_at()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = clock_timestamp();
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;

      CREATE OR REPLACE TRIGGER users_updated_at
      BEFORE UPDATE ON users
      FOR EACH ROW
      EXECUTE FUNCTION eventhive_set_updated_at();

      CREATE OR REPLACE TRIGGER events_updated_at
      BEFORE UPDATE ON events
      FOR EACH ROW
      EXECUTE FUNCTION eventhive_set_updated_at();

      CREATE OR REPLACE TRIGGER bookings_updated_at
      BEFORE UPDATE ON bookings
      FOR EACH ROW
      EXECUTE FUNCTION eventhive_set_updated_at();
    `);

    // Prevent deletion of events with confirmed bookings
    await client.query(`
      CREATE OR REPLACE FUNCTION prevent_confirmed_event_deletion()
      RETURNS TRIGGER AS $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM bookings
          WHERE event_id = OLD.id
          AND status = 'confirmed'
        ) THEN
          RAISE EXCEPTION 'Event has confirmed bookings'
            USING ERRCODE = '23514';
        END IF;

        RETURN OLD;
      END;
      $$ LANGUAGE plpgsql;

      CREATE OR REPLACE TRIGGER prevent_event_deletion
      BEFORE DELETE ON events
      FOR EACH ROW
      EXECUTE FUNCTION prevent_confirmed_event_deletion();
    `);

    await client.query("COMMIT");

    console.log("Users table ready");
    console.log("Events table ready");
    console.log("Bookings table ready");
    console.log("Database initialized successfully");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};