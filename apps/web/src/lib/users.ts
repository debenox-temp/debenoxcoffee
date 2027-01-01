import { randomBytes } from "crypto";
import { query, queryOne, withTransaction } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import type { UserRole } from "@/lib/auth/session";

/**
 * Login account data access. Admin accounts are standalone; customer accounts
 * are linked 1:1 to a `customers` row (customers.id === users.id).
 */

type Row = Record<string, unknown>;

export interface UserRecord {
  id: string;
  username: string;
  email: string | null;
  role: UserRole;
  customer_name: string | null;
  mobile_no: string | null;
  customer: string | null;
  is_active: boolean;
  created_at: string;
}

export interface CreateUserInput {
  username: string;
  email?: string;
  password: string;
  role: UserRole;
  name?: string;
  mobile_no?: string;
}

function newId(): string {
  return `usr_${randomBytes(8).toString("hex")}`;
}

function mapUser(r: Row): UserRecord {
  return {
    id: String(r.id),
    username: String(r.username),
    email: r.email ? String(r.email) : null,
    role: r.role === "admin" ? "admin" : "customer",
    customer_name: r.customer_name ? String(r.customer_name) : null,
    mobile_no: r.mobile_no ? String(r.mobile_no) : null,
    customer: r.customer ? String(r.customer) : null,
    is_active: Boolean(r.is_active),
    created_at: String(r.created_at),
  };
}

const USER_SELECT = `
  SELECT u.id, u.username, u.email, u.role, u.is_active, u.created_at,
         c.customer_name, c.mobile_no, c.customer
    FROM users u
    LEFT JOIN customers c ON c.id = u.customer_id
`;

export async function listUsers(): Promise<UserRecord[]> {
  const rows = await query<Row>(`${USER_SELECT} ORDER BY u.created_at`);
  return rows.map(mapUser);
}

export async function getUserById(id: string): Promise<UserRecord | null> {
  const row = await queryOne<Row>(`${USER_SELECT} WHERE u.id = $1`, [id]);
  return row ? mapUser(row) : null;
}

/** Resolve a login by username or email, including password hash and role. */
export async function getUserForAuth(identifier: string) {
  return queryOne<Row>(
    `SELECT u.id, u.username, u.email, u.password_hash, u.role, u.is_active,
            c.customer_name, c.email AS customer_email
       FROM users u
       LEFT JOIN customers c ON c.id = u.customer_id
      WHERE (lower(u.username) = lower($1) OR lower(u.email) = lower($1))
        AND u.is_active = TRUE`,
    [identifier],
  );
}

export async function createUser(input: CreateUserInput): Promise<UserRecord> {
  const username = input.username.trim();
  if (!username) throw new Error("Username is required");
  if (!input.password || input.password.length < 4) {
    throw new Error("Password must be at least 4 characters");
  }

  const existing = await queryOne<Row>(
    "SELECT id FROM users WHERE lower(username) = lower($1) OR ($2::text IS NOT NULL AND lower(email) = lower($2))",
    [username, input.email ?? null],
  );
  if (existing) throw new Error("A user with that username or email already exists");

  const id = newId();
  const passwordHash = hashPassword(input.password);

  return withTransaction(async (client) => {
    let customerId: string | null = null;
    let customerName: string | null = null;
    let customerCode: string | null = null;

    if (input.role === "customer") {
      const name = input.name?.trim() || username;
      const seq = await client.query<{ n: string }>("SELECT nextval('customer_seq') AS n");
      customerCode = `CUST-${String(seq.rows[0].n).padStart(4, "0")}`;
      customerId = id; // customers.id === users.id
      customerName = name;
      await client.query(
        `INSERT INTO customers (id, customer, customer_name, customer_group, mobile_no, email, address)
         VALUES ($1, $2, $3, 'Individual', $4, $5, $6::jsonb)`,
        [
          customerId,
          customerCode,
          name,
          input.mobile_no ?? null,
          input.email ?? null,
          JSON.stringify({ phone: input.mobile_no ?? null }),
        ],
      );
    } else {
      customerName = input.name?.trim() || "Debenox Admin";
    }

    await client.query(
      `INSERT INTO users (id, username, email, password_hash, role, customer_id)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, username, input.email ?? null, passwordHash, input.role, customerId],
    );

    return {
      id,
      username,
      email: input.email ?? null,
      role: input.role,
      customer_name: customerName,
      mobile_no: input.mobile_no ?? null,
      customer: customerCode,
      is_active: true,
      created_at: new Date().toISOString(),
    };
  });
}

export async function deleteUser(id: string): Promise<void> {
  // Deleting the user cascades nothing by default; the linked customer row is
  // removed explicitly so orders/receipts are not orphaned to a dead account.
  await withTransaction(async (client) => {
    const user = await client.query<Row>("SELECT customer_id FROM users WHERE id = $1", [id]);
    await client.query("DELETE FROM users WHERE id = $1", [id]);
    if (user.rows[0]?.customer_id) {
      await client.query("DELETE FROM customers WHERE id = $1", [user.rows[0].customer_id as string]);
    }
  });
}

export async function updateUserPassword(id: string, newPassword: string): Promise<void> {
  if (!newPassword || newPassword.length < 4) {
    throw new Error("Password must be at least 4 characters");
  }
  await query(
    `UPDATE users SET password_hash = $2, reset_token = NULL, reset_expires = NULL, updated_at = now()
      WHERE id = $1`,
    [id, hashPassword(newPassword)],
  );
}

export async function setUserResetToken(id: string, token: string, expiresAt: Date): Promise<void> {
  await query(
    "UPDATE users SET reset_token = $2, reset_expires = $3 WHERE id = $1",
    [id, token, expiresAt],
  );
}

export async function getUserByResetToken(token: string) {
  return queryOne<Row>(
    `SELECT id, username, email FROM users
      WHERE reset_token = $1 AND reset_expires > now() AND is_active = TRUE`,
    [token],
  );
}
