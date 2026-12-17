"use client";

import { useState } from "react";
import { CircleCheck, Copy, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

type NewLoginProps = {
  title: string;
  /** "Étudiant enregistré : Amine Chaabane." */
  message: string;
  email: string;
  password: string;
  /** Sign-in page of this account: "/login/etudiant". */
  loginPath: string;
  /** Where to go once the password is noted. */
  next: { href: string; label: string };
};

/** The same for a student: back to their dossier afterwards. */
export function StudentNewLogin({ studentId, ...login }: Pick<NewLoginProps, "message" | "email" | "password"> & { studentId: number }) {
  return (
    <NewLogin
      title="Accès à remettre à l'étudiant"
      loginPath="/login/etudiant"
      next={{ href: `/etudiants/${studentId}`, label: "Ouvrir le dossier" }}
      {...login}
    />
  );
}

/** A password just generated. Not a dialog on purpose: closing one by mistake would lose it for good. */
export function NewLogin({ title, message, email, password, loginPath, next }: NewLoginProps) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      const address = `${window.location.origin}${loginPath}`;
      await navigator.clipboard.writeText(`Auto École Anis : ${address}\nE-mail : ${email}\nMot de passe : ${password}`);
      setCopied(true);
    } catch {
      // Clipboard refused by the browser: the password can still be selected and noted.
    }
  };

  return (
    <Card title={title} index={0} className="max-w-3xl">
      <p role="status" className="flex items-center gap-2 text-sm text-emerald-300">
        <CircleCheck aria-hidden="true" className="size-4 shrink-0" />
        {message}
      </p>
      <dl className="mt-5 space-y-4 rounded-xl border border-white/[0.06] bg-white/[0.03] p-4">
        <div>
          <dt className="text-xs text-zinc-400">E-mail</dt>
          <dd className="select-all break-all font-semibold text-white">{email}</dd>
        </div>
        <div>
          <dt className="text-xs text-zinc-400">Mot de passe</dt>
          <dd className="select-all font-mono text-2xl font-bold tracking-wide text-white">{password}</dd>
        </div>
      </dl>
      <p className="mt-4 flex items-start gap-2 text-sm text-amber-200">
        <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-300" />
        Ce mot de passe ne sera plus affiché. Notez-le ou copiez-le avant de continuer.
      </p>
      <div className="mt-6 flex flex-col-reverse gap-3 border-t border-white/[0.06] pt-6 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={copy}>
          <Copy aria-hidden="true" className="size-4" />
          <span aria-live="polite">{copied ? "Copié" : "Copier l'accès"}</span>
        </Button>
        <Button href={next.href}>{next.label}</Button>
      </div>
    </Card>
  );
}
