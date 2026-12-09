"use client";
import { useEffect, useState } from "react";
import Modal from "./modal";
import Icon from "../discovery/icon";

export type Visitor = { id: string; name: string };

export default function VisitorLogin({ user, onUser, open, onClose, torob = false }: {
  user: Visitor | null;
  onUser: (user: Visitor) => void;
  open: boolean;
  onClose: () => void;
  torob?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/visitor").then(response => response.json()).then(({ user }) => {
      if (active && user) onUser(user);
    }).catch(() => {});
    return () => { active = false; };
  }, [onUser]);

  async function signIn() {
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/visitor", { method: "POST" });
      const result = await response.json();
      if (!response.ok || !result.user) throw Error(result.error || "ورود انجام نشد. دوباره تلاش کن.");
      onUser(result.user);
      onClose();
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal open={open} title={user ? "حساب کاربری" : "ورود و ثبت‌نام"} onClose={onClose} busy={pending}
      footer={<div className="mx-form-actions mx-dialog-actions visitor-login-actions">
        {user ? <button type="button" className={torob ? "secondary-button" : "mx-outline"} onClick={onClose}>بستن</button> : <>
          <button type="button" className={torob ? "primary-button" : "mixin-primary"} disabled={pending} onClick={() => void signIn()}>
            <Icon name="user" size={18} />
            {pending ? "در حال ورود…" : "ورود آزمایشی"}
          </button>
          <button type="button" className={torob ? "secondary-button" : "mx-outline"} disabled={pending} onClick={onClose}>انصراف</button>
        </>}
      </div>}>
      <div className="mx-commerce-flow">
        <p>{user ? `با حساب «${user.name}» وارد شده‌ای.` : "با حساب آزمایشی وارد شو تا بتوانی رزرو را ادامه بدهی."}</p>
        <p className="mx-muted">{user ? "این حساب برای امتحان مسیر رزرو است." : "انتخاب‌های رزرو بعد از ورود حفظ می‌شوند."}</p>
        {error && <p className="mx-client-update-error" role="alert">{error}</p>}
      </div>
    </Modal>
  );
}
