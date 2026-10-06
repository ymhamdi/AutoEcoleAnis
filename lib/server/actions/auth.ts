"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { canAccessPath, isRole, ROLE_HOME } from "@/lib/roles";
import { db } from "../db";
import { getDummyHash, verifyPassword } from "../password";
import { clearLoginFailures, isLoginBlocked, recordLoginFailure } from "../rate-limit";
import { createSession, destroySession } from "../session";

export type LoginState = { error?: string; email?: string } | undefined;

type UserRow = { id: number; role: string; password_hash: string; active: number };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "");

  if (!email || !password) {
    return { error: "Saisissez votre adresse e-mail et votre mot de passe.", email };
  }

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const limiterKey = `${ip}|${email}`;
  if (isLoginBlocked(limiterKey)) {
    return { error: "Trop de tentatives. Réessayez dans 15 minutes.", email };
  }

  const user = db()
    .prepare("SELECT id, role, password_hash, active FROM users WHERE email = ?")
    .get(email) as UserRow | undefined;

  // Always run the hash comparison so timing doesn't reveal whether the account exists.
  const valid = await verifyPassword(password, user?.password_hash ?? getDummyHash());

  if (!user || !valid || !user.active || !isRole(user.role)) {
    recordLoginFailure(limiterKey);
    return { error: "Adresse e-mail ou mot de passe incorrect.", email };
  }

  clearLoginFailures(limiterKey);
  await createSession(user.id);

  // Only follow internal paths the role is allowed to open.
  const target =
    next.startsWith("/") && !next.startsWith("//") && canAccessPath(user.role, next.split("?")[0]!)
      ? next
      : ROLE_HOME[user.role];
  redirect(target);
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
