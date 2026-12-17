import "server-only";
import { db } from "./db";

// Checks shared by the student and staff forms.

/** "98412309" → "98 412 309"; "" when empty, null when it isn't an 8-digit number. */
export function parsePhone(input: string): string | null {
  const digits = input.replace(/\s/g, "");
  if (!digits) return "";
  return /^\d{8}$/.test(digits) ? `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}` : null;
}

/** What is wrong with a login e-mail, null when it can be used. `id`: the user it is meant for. */
export function emailError(email: string, id: number | null) {
  if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Adresse e-mail invalide.";
  const taken = db().prepare("SELECT active FROM users WHERE email = ? AND id IS NOT ?").get(email, id) as { active: number } | undefined;
  if (!taken) return null;
  return taken.active ? "Cette adresse est déjà utilisée par un autre compte." : "Cette adresse appartient à un compte retiré : remettez-le en service.";
}
