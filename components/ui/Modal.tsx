"use client";

import { useEffect, useRef, type ReactNode } from "react";

type ModalProps = {
  id: string;
  title: string;
  subtitle?: ReactNode;
  /** Called once closed, whichever way (button, Escape): unmount the modal there. */
  onClose: () => void;
  children: (close: () => void) => ReactNode;
};

/** Native modal, open while mounted: focus trap, Escape and focus return come with it. */
export function Modal({ id, title, subtitle, onClose, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      id={id}
      aria-labelledby={`${id}-title`}
      // React also delivers the close event of a dialog nested inside (WarningDialog).
      onClose={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl border border-white/10 bg-surface p-5 text-zinc-200 shadow-2xl backdrop:bg-black/70 sm:p-6"
    >
      <div className="mb-5 print:hidden">
        <h2 id={`${id}-title`} className="text-lg font-extrabold text-white">
          {title}
        </h2>
        {subtitle && <p className="mt-1 text-sm text-zinc-400">{subtitle}</p>}
      </div>
      {children(() => ref.current?.close())}
    </dialog>
  );
}
