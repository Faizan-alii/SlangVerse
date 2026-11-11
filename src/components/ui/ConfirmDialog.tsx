import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "./Button";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** An extra action between cancel and confirm (for example "Review unanswered"). */
  extra?: { label: string; onClick: () => void };
  onConfirm: () => void;
  onCancel: () => void;
  tone?: "primary" | "danger";
}

/**
 * A modal confirmation. The cancel button is focused when it opens, Tab stays inside it, Escape cancels, and focus
 * returns to the control that opened it.
 */
export function ConfirmDialog({ open, title, children, confirmLabel, cancelLabel = "Cancel", extra, onConfirm, onCancel, tone = "primary" }: ConfirmDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const panel = useRef<HTMLDivElement | null>(null);
  const cancel = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    cancel.current?.focus();
    return () => previous?.focus?.();
  }, [open]);

  if (!open) return null;

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.stopPropagation();
      onCancel();
      return;
    }
    if (event.key !== "Tab" || !panel.current) return;
    const focusable = [...panel.current.querySelectorAll<HTMLElement>("button:not([disabled])")];
    if (focusable.length === 0) return;
    const first = focusable[0]!;
    const last = focusable[focusable.length - 1]!;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-ink/50 p-4" onKeyDown={onKeyDown} onMouseDown={(event) => event.target === event.currentTarget && onCancel()}>
      <div ref={panel} role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId} className="w-full max-w-md rounded-panel border-2 border-ink bg-white p-6 shadow-sticker">
        <h2 id={titleId} className="font-display text-2xl font-bold">
          {title}
        </h2>
        <div id={descriptionId} className="mt-2 text-base leading-relaxed text-ink/80">
          {children}
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button ref={cancel} type="button" onClick={onCancel} className="inline-flex h-10 items-center rounded-full border-2 border-ink bg-white px-4 font-display text-sm font-bold hover:bg-lavender">
            {cancelLabel}
          </button>
          {extra ? (
            <Button variant="outline" size="sm" onClick={extra.onClick}>
              {extra.label}
            </Button>
          ) : null}
          <Button variant={tone === "danger" ? "brand" : "primary"} size="sm" className={tone === "danger" ? "!bg-coral" : undefined} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
