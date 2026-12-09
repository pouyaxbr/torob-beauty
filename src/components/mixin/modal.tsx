"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";
import Icon from "../discovery/icon";
export default function Modal({
  open,
  title,
  onClose,
  children,
  wide = false,
  side = false,
  back = false,
  backLabel = "بازگشت",
  busy = false,
  footer,
  topContent,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  side?: boolean;
  back?: boolean;
  backLabel?: string;
  busy?: boolean;
  footer?: ReactNode;
  topContent?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    id = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;
    const previous = document.activeElement as HTMLElement | null,
      overflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, [open]);
  if (!open) return null;
  return (
    <dialog
      ref={ref}
      className={"discovery-dialog mx-dialog " + (wide ? "mx-dialog-wide" : "") + (side ? " mx-dialog-side" : "") + (footer || topContent ? " mx-dialog-framed" : "")}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!busy) onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !busy) {
          const r = ref.current!.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose();
        }
      }}
    >
      <header className={"dialog-title"+(back ? " mx-dialog-back-title" : "")}>
        {back && <button className="icon-button" type="button" aria-label={backLabel} disabled={busy} onClick={onClose}><Icon name="arrow"/></button>}
        <h2 id={id}>{title}</h2>
        {!back && <button
          className="icon-button"
          type="button"
          aria-label={"بستن " + title}
          disabled={busy}
          onClick={onClose}
        >
          <Icon name="close" />
        </button>}
      </header>
      {topContent && <div className="mx-modal-top">{topContent}</div>}
      <div className="mx-dialog-body">{children}</div>
      {footer && <footer className="mx-modal-footer">{footer}</footer>}
    </dialog>
  );
}
export function FormActions({
  label = "ذخیره تغییرات",
  onCancel,
  pending = false,
  disabled = false,
  danger = false,
}: {
  label?: string;
  onCancel: () => void;
  pending?: boolean;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <div className="mx-form-actions mx-dialog-actions">
      <button
        type="submit"
        className={danger ? "mixin-primary mx-danger-primary" : "mixin-primary"}
        disabled={pending || disabled}
      >
        <Icon name={danger ? "trash" : "check"} size={18} />
        {pending ? "ذخیره..." : label}
      </button>
      <button
        type="button"
        className="mx-outline"
        disabled={pending}
        onClick={onCancel}
      >
        <Icon name="close" size={18} />
        انصراف
      </button>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, label, pending = false, disabled = false, onClose, onConfirm }: {
  open: boolean; title: string; message: string; label: string; pending?: boolean; disabled?:boolean;
  onClose: () => void; onConfirm: () => void | Promise<void>;
}) {
  return <Modal open={open} title={title} busy={pending} onClose={onClose}>
    <div className="mx-confirm-content"><p>{message}</p>
      <div className="mx-form-actions mx-dialog-actions">
        <button type="button" className="mixin-primary mx-danger-primary" disabled={pending || disabled} onClick={() => void onConfirm()}><Icon name={label === "خروج از حساب" ? "logout" : label === "قطع اتصال" ? "unlink" : label === "غیرفعال کردن" || label === "بستن نوبت" || label === "بستن سانس" ? "close" : "trash"} size={18}/>{pending ? "در حال انجام..." : label}</button>
        <button type="button" className="mx-outline" disabled={pending} onClick={onClose}><Icon name="close" size={18}/>انصراف</button>
      </div>
    </div>
  </Modal>;
}
