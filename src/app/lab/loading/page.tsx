"use client";
import { useState } from "react";
import {
  BrandLoader,
  ProductSkeleton,
  ResultsSkeleton,
  SummarySkeleton,
} from "../../../components/discovery/loading";
export default function LoadingPreview() {
  const [dark, setDark] = useState(false);
  return (
    <main
      className="discovery-app loading-preview"
      data-mode={dark ? "dark" : "light"}
      dir="rtl"
    >
      <header>
        <div>
          <h1>پیش نمایش بارگذاری</h1>
          <p>این صفحه فقط نمایش حالت انتظار است؛ داده ای دریافت نمی شود.</p>
        </div>
        <button className="secondary-button" onClick={() => setDark(!dark)}>
          {dark ? "حالت روشن" : "حالت تاریک"}
        </button>
      </header>
      <section>
        <h2>شروع جستجو و ادامه رزرو</h2>
        <BrandLoader label="در حال بررسی سانس و آماده کردن ادامه رزرو" />
      </section>
      <section>
        <h2>خلاصه سانس های تقویم</h2>
        <div className="calendar-availability">
          <SummarySkeleton />
        </div>
      </section>
      <section>
        <h2>محصولات مرتبط</h2>
        <ProductSkeleton />
      </section>
      <section>
        <h2>باشگاه ها و سانس ها</h2>
        <ResultsSkeleton />
      </section>
    </main>
  );
}
