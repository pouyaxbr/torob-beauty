"use client";
import { useEffect,useState } from "react";
import Modal from "./modal";
import Icon from "../sport/icon";
export type Visitor={id:string;name:string};
export default function VisitorLogin({user,onUser,open,onClose}:{user:Visitor|null;onUser:(u:Visitor)=>void;open:boolean;onClose:()=>void}){
  const [pending,setPending]=useState(false),[error,setError]=useState("");
  useEffect(()=>{let active=true;fetch("/api/visitor").then(r=>r.json()).then(v=>{if(active && v.user)onUser(v.user);}).catch(()=>{});return()=>{active=false;};},[onUser]);
  return <Modal open={open} title="ورود / ثبت نام" onClose={onClose} busy={pending}><div className="mx-commerce-flow"><p>{user ? "با حساب آزمایشی وارد شده ای." : "برای ادامه رزرو وارد حسابت شو. انتخاب های رزرو حفظ می شوند."}</p><p className="mx-muted">ورود این نمونه آزمایشی است و به حساب واقعی ترب متصل نیست.</p>{error && <p role="alert">{error}</p>}<button type="button" className="mixin-primary" disabled={pending} onClick={async()=>{setPending(true);setError("");try{const r=await fetch("/api/visitor",{method:"POST"});const v=await r.json();if(!r.ok)throw Error(v.error);onUser(v.user);onClose();}catch(e){setError((e as Error).message);}finally{setPending(false);}}}><Icon name="user" size={18}/>{pending ? "در حال ورود..." : "ورود آزمایشی"}</button></div></Modal>;
}
