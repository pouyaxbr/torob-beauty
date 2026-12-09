"use client";
import { useId, useState } from "react";
import type { MixinAccount } from "../../lib/booking/mixin-model";
import { useToast } from "./toasts";
import Icon from "../discovery/icon";
import Modal, { FormActions } from "./modal";
import { NumberInput } from "./controls";

function PasswordField({ label, value, onChange, autoComplete, hint, error, disabled = false }: {
  label: string; value: string; onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password"; hint?: string; error?: string; disabled?: boolean;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return <div className="mx-password-field">
    <label htmlFor={id}>{label}</label>
    <div className={"mx-password-control" + (error ? " has-error" : "")}>
      <input id={id} type={visible ? "text" : "password"} dir="ltr" required maxLength={128}
        autoComplete={autoComplete} value={value} onChange={e=>onChange(e.target.value)}
        minLength={autoComplete === "new-password" ? 10 : undefined} disabled={disabled}
        aria-invalid={!!error} aria-describedby={error || hint ? id+"-hint" : undefined}/>
      <button type="button" className="mx-password-reveal" aria-label={(visible ? "پنهان کردن " : "نمایش ")+label}
        aria-pressed={visible} disabled={disabled} onClick={()=>setVisible(!visible)}>
        <Icon name={visible ? "eyeOff" : "eye"} size={20}/>
      </button>
    </div>
    {(error || hint) && <p id={id+"-hint"} className={error ? "mx-field-error" : "mx-field-hint"}>{error || hint}</p>}
  </div>;
}

export default function Profile({ account, onUpdate }: {
  account: MixinAccount; onUpdate: (a: MixinAccount) => void;
}) {
  const notify = useToast();
  const profileId = useId();
  const [name, setName] = useState(account.name), [phone, setPhone] = useState(account.phone || "");
  const [saved, setSaved] = useState({name:account.name,phone:account.phone || ""});
  const [nameTouched,setNameTouched] = useState(false), [phoneTouched,setPhoneTouched] = useState(false);
  const [busy,setBusy] = useState(false), [profileError,setProfileError] = useState("");
  const [passwordOpen,setPasswordOpen] = useState(false), [passwordBusy,setPasswordBusy] = useState(false);
  const [currentPassword,setCurrentPassword] = useState(""), [newPassword,setNewPassword] = useState(""), [repeatPassword,setRepeatPassword] = useState("");
  const [passwordError,setPasswordError] = useState("");
  const validName = name.trim().length >= 2 && name.trim().length <= 80;
  const validPhone = !phone || /^09\d{9}$/.test(phone);
  const dirty = name.trim() !== saved.name || phone !== saved.phone;
  const repeatError = repeatPassword && repeatPassword !== newPassword ? "تکرار رمز با رمز جدید یکسان نیست." : "";
  const samePasswordError = newPassword && newPassword === currentPassword ? "رمز جدید باید با رمز فعلی متفاوت باشد." : "";
  function closePassword() {
    setPasswordOpen(false); setCurrentPassword(""); setNewPassword(""); setRepeatPassword(""); setPasswordError("");
  }
  return <>
    <form className="mixin-panel mx-account-form" onSubmit={async event=>{
      event.preventDefault(); setNameTouched(true); setPhoneTouched(true);
      if(!validName || !validPhone || !dirty || busy) return;
      setBusy(true); setProfileError("");
      try {
        const response=await fetch("/api/mixin/profile",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({name:name.trim(),phone})});
        const result=await response.json();
        if(!response.ok) throw Error(result.error || "ذخیره اطلاعات انجام نشد.");
        onUpdate(result.account); setName(result.account.name); setPhone(result.account.phone || "");
        setSaved({name:result.account.name,phone:result.account.phone || ""});
        notify("اطلاعات کاربری ذخیره شد.");
      } catch(error) {
        const message=error instanceof Error ? error.message : "ذخیره اطلاعات انجام نشد؛ دوباره تلاش کن.";
        setProfileError(message); notify(message,"error");
      } finally {setBusy(false);}
    }}>
      <header className="mx-profile-heading"><h2>اطلاعات کاربری</h2>
        <span className={"mx-badge "+(/^09\d{9}$/.test(account.phone || "") ? "success" : "")}>{/^09\d{9}$/.test(account.phone || "") ? "موبایل ثبت شده" : "موبایل ثبت نشده"}</span>
      </header>
      <fieldset className="mx-profile-fields" disabled={busy}>
        <div className="mx-profile-field-grid">
          <div className="mx-profile-field"><label htmlFor={profileId+"-name"}>نام و نام خانوادگی</label>
            <input id={profileId+"-name"} value={name} onChange={e=>{setName(e.target.value);setProfileError("");}} onBlur={()=>setNameTouched(true)} required minLength={2} maxLength={80} autoComplete="name"
              aria-invalid={nameTouched && !validName} aria-describedby={nameTouched && !validName ? "mx-profile-name-error" : undefined}/>
            {nameTouched && !validName && <span id="mx-profile-name-error" className="mx-field-error">نام و نام خانوادگی را کامل وارد کن.</span>}
          </div>
          <div className="mx-profile-field"><label htmlFor={profileId+"-phone"}>شماره موبایل</label>
            <NumberInput id={profileId+"-phone"} value={phone} onValue={value=>{setPhone(value);setProfileError("");}} grouped={false} maxLength={11} autoComplete="tel" onBlur={()=>setPhoneTouched(true)}
              aria-invalid={phoneTouched && !validPhone} aria-describedby="mx-profile-phone-hint"/>
            <span id="mx-profile-phone-hint" className={phoneTouched && !validPhone ? "mx-field-error" : "mx-field-hint"}>{phoneTouched && !validPhone ? "شماره موبایل باید ۱۱ رقم باشد و با ۰۹ شروع شود." : !phone ? "برای تکمیل اطلاعات حساب، شماره موبایلت را وارد کن." : ""}</span>
          </div>
        </div>
        <label className="mx-profile-email">ایمیل ورود
          <div className="mx-profile-email-control"><Icon name="lock" size={18}/><input type="email" value={account.email} readOnly dir="ltr" autoComplete="username"/></div>
        </label>
      </fieldset>
      <section className="mx-profile-security">
        <div><h3>رمز عبور</h3><p>برای تغییر رمز، رمز فعلی را وارد کن.</p></div>
        <button className="mx-outline" type="button" disabled={busy} onClick={()=>{setPasswordError("");setPasswordOpen(true);}}><Icon name="lock" size={18}/>تغییر رمز عبور</button>
      </section>
      {profileError && <p className="mx-profile-error mx-field-error" role="alert">{profileError}</p>}
      <footer className="mx-profile-footer mx-form-actions">
        <span className="mx-profile-save-state" role="status"><Icon name={dirty ? "alert" : "check"} size={17}/>{dirty ? "تغییرات ذخیره نشده" : "تغییری برای ذخیره نیست"}</span>
        <button type="submit" className="mixin-primary" disabled={busy || !dirty || !validName || !validPhone}><Icon name="check" size={18}/>{busy ? "در حال ذخیره..." : "ذخیره اطلاعات"}</button>
      </footer>
    </form>
    <Modal open={passwordOpen} title="تغییر رمز عبور" busy={passwordBusy} onClose={closePassword}>
      <form className="mx-editor-form mx-password-form" onSubmit={async event=>{
        event.preventDefault();
        if(passwordBusy || !currentPassword || newPassword.length<10 || repeatError || samePasswordError || !repeatPassword) return;
        setPasswordBusy(true);setPasswordError("");
        try {
          const response=await fetch("/api/mixin/password",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({currentPassword,newPassword})});
          const result=await response.json();
          if(!response.ok) throw Error(result.error || "تغییر رمز انجام نشد.");
          closePassword();notify("رمز عبور تغییر کرد.");
        } catch(error) {
          const message=error instanceof Error ? error.message : "تغییر رمز انجام نشد؛ دوباره تلاش کن.";
          setPasswordError(message);notify(message,"error");
        } finally {setPasswordBusy(false);}
      }}>
        <PasswordField label="رمز فعلی" value={currentPassword} onChange={value=>{setCurrentPassword(value);setPasswordError("");}} autoComplete="current-password" disabled={passwordBusy}/>
        <PasswordField label="رمز جدید" value={newPassword} onChange={value=>{setNewPassword(value);setPasswordError("");}} autoComplete="new-password" hint="حداقل ۱۰ کاراکتر" error={samePasswordError || undefined} disabled={passwordBusy}/>
        <PasswordField label="تکرار رمز جدید" value={repeatPassword} onChange={value=>{setRepeatPassword(value);setPasswordError("");}} autoComplete="new-password" error={repeatError || undefined} disabled={passwordBusy}/>
        {passwordError && <p className="mx-field-error" role="alert">{passwordError}</p>}
        <FormActions label="تغییر رمز" pending={passwordBusy} disabled={!currentPassword || newPassword.length<10 || !repeatPassword || !!repeatError || !!samePasswordError} onCancel={closePassword}/>
      </form>
    </Modal>
  </>;
}
