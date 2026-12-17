import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { SESSION_COOKIE, SESSION_TTL_MS } from "@/lib/auth-constants";
import { isRole, ROLE_HOME, type Role } from "@/lib/roles";
import type { SessionUser } from "@/lib/types";
import { fullName } from "@/lib/utils";
import { db } from "./db";

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: number) {
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;

  const conn = db();
  conn.prepare("DELETE FROM sessions WHERE expires_at < ?").run(now);
  conn.prepare("INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)").run(
    hashToken(token),
    userId,
    expiresAt,
    now,
  );

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(expiresAt),
  });
}

export async function destroySession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) db().prepare("DELETE FROM sessions WHERE id = ?").run(hashToken(token));
  cookieStore.delete(SESSION_COOKIE);
}

/** Signs a user out everywhere but here, once they have changed their password. */
export async function destroyOtherSessions(userId: number) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? "";
  db().prepare("DELETE FROM sessions WHERE user_id = ? AND id != ?").run(userId, hashToken(token));
}

type SessionRow = {
  id: number;
  email: string;
  role: string;
  first_name: string;
  last_name: string;
  expires_at: number;
};

/** The signed-in user, verified against the database. Memoized per request. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const row = db()
    .prepare(
      `SELECT u.id, u.email, u.role, u.first_name, u.last_name, s.expires_at
         FROM sessions s JOIN users u ON u.id = s.user_id
        WHERE s.id = ? AND u.active = 1`,
    )
    .get(hashToken(token)) as SessionRow | undefined;

  if (!row || row.expires_at < Date.now() || !isRole(row.role)) return null;

  return {
    id: row.id,
    email: row.email,
    role: row.role,
    firstName: row.first_name,
    lastName: row.last_name,
    name: fullName(row.first_name, row.last_name),
  };
});

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Ensures the user has one of the roles; otherwise sends them to their own home. */
export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect(ROLE_HOME[user.role]);
  return user;
}
