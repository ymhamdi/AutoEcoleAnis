import { CircleCheck } from "lucide-react";

/** Confirmation shown after a redirect (?ok=…): the message for that key, nothing when there is none. */
export function SavedNotice({ ok, messages }: { ok: string | string[] | undefined; messages: Record<string, string> }) {
  const message = typeof ok === "string" && Object.hasOwn(messages, ok) ? messages[ok] : undefined;
  if (!message) return null;
  return (
    <div
      role="status"
      className="flex animate-fade-up items-center gap-3 rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200 motion-reduce:animate-none"
    >
      <CircleCheck aria-hidden="true" className="size-4 shrink-0" />
      {message}
    </div>
  );
}
