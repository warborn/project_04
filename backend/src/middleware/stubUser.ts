import type { Request, Response, NextFunction } from "express";
import { pool } from "../db.ts";

export type StaffUser = {
  id: string;
  fullName: string;
  email: string;
  role: "admin" | "cashier" | "barista";
};

declare global {
  namespace Express {
    interface Request {
      staff?: StaffUser;
    }
  }
}

export async function stubUser(req: Request, res: Response, next: NextFunction) {
  try {
    const headerId = req.get("X-Staff-User-Id");
    const result = headerId
      ? await pool.query(
          `SELECT id, full_name, email, role
           FROM staff_users
           WHERE id = $1 AND is_active = TRUE`,
          [headerId],
        )
      : await pool.query(
          `SELECT id, full_name, email, role
           FROM staff_users
           WHERE email = $1 AND is_active = TRUE`,
          [process.env.STUB_STAFF_EMAIL ?? "karla@intensocafe.mx"],
        );

    if (result.rowCount === 0) {
      res.status(503).json({
        error: "No hay un usuario de staff activo. Corre el seed primero.",
      });
      return;
    }

    const row = result.rows[0];
    req.staff = {
      id: String(row.id),
      fullName: row.full_name,
      email: row.email,
      role: row.role,
    };
    next();
  } catch (err) {
    next(err);
  }
}
