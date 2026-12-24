import bcrypt from "bcrypt";
import jwt, { SignOptions } from "jsonwebtoken";
import { pool } from "../../config/db";
import { env } from "../../config/env";
import AppError from "../../utils/AppError";
import type { UserRole } from "../../types/express";
import { LoginInput, SignupInput } from "./auth.validation";

const SALT_ROUNDS = 10;

interface UserRow {
  id: number;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  created_at: Date;
  updated_at: Date;
}

const signup = async (payload: SignupInput) => {
  const { name, email, password, role = "attendee" } = payload;

  const existing = await pool.query("SELECT id FROM users WHERE email = $1", [email]);

  if (existing.rowCount) {
    throw new AppError(409, "Email already registered");
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  const result = await pool.query<Omit<UserRow, "password">>(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, created_at, updated_at`,
    [name, email, hashedPassword, role]
  );

  return result.rows[0];
};

const login = async (payload: LoginInput) => {
  const { email, password } = payload;

  const result = await pool.query<UserRow>(
    "SELECT id, name, email, password, role FROM users WHERE email = $1",
    [email]
  );

  const user = result.rows[0];
  const invalidMessage = "Invalid email or password";

  if (!user) {
    throw new AppError(401, invalidMessage);
  }

  const isMatch = await bcrypt.compare(password, user.password);

  if (!isMatch) {
    throw new AppError(401, invalidMessage);
  }

  const token = jwt.sign({ id: user.id, role: user.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  });

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
};

export const authService = { signup, login };
