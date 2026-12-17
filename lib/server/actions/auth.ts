"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { espaceForRole, getEspace, loginHref, type EspaceSlug } from "@/lib/espaces";
import { canAccessPath, isRole, ROLE_HOME } from "@/lib/roles";
import { db } from "../db";
import { getDummyHash, hashPassword, verifyPassword } from "../password";
import { clearLoginFailures, isLoginBlocked, recordLoginFailure } from "../rate-limit";
import { createSession, destroyOtherSessions, destroySession, getCurrentUser, requireRole } from "../session";

export type LoginState =
  | {
      error?: string;
      /** Set when the credentials are valid but belong to another espace. */
      otherEspace?: { slug: EspaceSlug; label: string };
    }
  | undefined;

type UserRow = { id: number; role: string; password_hash: string; active: number };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "");
  const espace = getEspace(String(formData.get("espace") ?? ""));

  if (!espace) return { error: "Choisissez votre espace de connexion." };
  if (!email || !password) return { error: "Saisissez votre adresse e-mail et votre mot de passe." };

  // The web server or tunnel in front of the app writes the visitor's address last. Anything before it was sent by the visitor.
  const ip = (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";
  const limiterKey = `${ip}|${email}`;
  if (isLoginBlocked(limiterKey)) {
    return { error: "Trop de tentatives. Réessayez dans 15 minutes." };
  }

  const user = db()
    .prepare("SELECT id, role, password_hash, active FROM users WHERE email = ?")
    .get(email) as UserRow | undefined;

  // Always run the hash comparison so timing doesn't reveal whether the account exists.
  const valid = await verifyPassword(password, user?.password_hash ?? getDummyHash());

  if (!user || !valid || !user.active || !isRole(user.role)) {
    recordLoginFailure(limiterKey);
    return { error: "Adresse e-mail ou mot de passe incorrect." };
  }
  clearLoginFailures(limiterKey);

  // Each espace only admits its own role; point the person to the right one.
  if (user.role !== espace.role) {
    const own = espaceForRole(user.role);
    return {
      error: `Ce compte n'a pas accès à l'${espace.title.toLowerCase()}.`,
      otherEspace: { slug: own.slug, label: own.title },
    };
  }

  await createSession(user.id);

  // Only follow internal paths the role is allowed to open.
  const target =
    next.startsWith("/") && !next.startsWith("//") && canAccessPath(user.role, next.split("?")[0]!)
      ? next
      : ROLE_HOME[user.role];
  redirect(target);
}

export type PasswordField = "currentPassword" | "newPassword" | "confirmPassword";
export type PasswordFormState = { ok?: boolean; error?: string; fieldErrors?: Partial<Record<PasswordField, string>> } | undefined;

/** Staff change their own password. Students keep the one the office gave them. */
export async function changePassword(_prev: PasswordFormState, formData: FormData): Promise<PasswordFormState> {
  const user = await requireRole("direction", "secretariat", "instructeur");
  const currentPassword = String(formData.get("currentPassword") ?? "");
  const newPassword = String(formData.get("newPassword") ?? "");

  const limiterKey = `mot-de-passe|${user.email}`;
  if (isLoginBlocked(limiterKey)) return { error: "Trop de tentatives. Réessayez dans 15 minutes." };

  const fieldErrors: Partial<Record<PasswordField, string>> = {};
  if (!currentPassword) fieldErrors.currentPassword = "Saisissez votre mot de passe actuel.";
  if (newPassword.length < 8) fieldErrors.newPassword = "8 caractères minimum.";
  else if (newPassword.length > 128) fieldErrors.newPassword = "128 caractères maximum.";
  else if (newPassword === currentPassword) fieldErrors.newPassword = "Choisissez un mot de passe différent de l'actuel.";
  if (!fieldErrors.newPassword && formData.get("confirmPassword") !== newPassword) {
    fieldErrors.confirmPassword = "Les deux mots de passe ne sont pas identiques.";
  }
  if (Object.keys(fieldErrors).length > 0) return { error: "Vérifiez les champs indiqués.", fieldErrors };

  const { password_hash: stored } = db().prepare("SELECT password_hash FROM users WHERE id = ?").get(user.id) as { password_hash: string };
  if (!(await verifyPassword(currentPassword, stored))) {
    recordLoginFailure(limiterKey);
    return { error: "Vérifiez les champs indiqués.", fieldErrors: { currentPassword: "Mot de passe actuel incorrect." } };
  }

  // Only over the password just checked: the gérant may have replaced it in the meantime.
  const { changes } = db()
    .prepare("UPDATE users SET password_hash = ? WHERE id = ? AND password_hash = ?")
    .run(await hashPassword(newPassword), user.id, stored);
  if (changes === 0) return { error: "Votre mot de passe a été remplacé entre-temps. Reconnectez-vous." };
  clearLoginFailures(limiterKey);
  await destroyOtherSessions(user.id);
  return { ok: true };
}

export async function logout() {
  const user = await getCurrentUser();
  await destroySession();
  redirect(loginHref(user ? espaceForRole(user.role) : undefined));
}
