"use client";
import Icon from "../discovery/icon";
import { number } from "../../lib/booking/catalog";
export type PublicReview = {
  id: string;
  name: string;
  stars: number;
  comment: string;
  reply?: string;
  verified?: boolean;
};
export function RatingSummary({
  rating,
  count,
  sample = false,
}: {
  rating: number;
  count: number;
  sample?: boolean;
}) {
  return (
    <span className="rating">
      <Icon name="star" size={15} />
      <b>{count ? number(rating) : "بدون امتیاز"}</b>
      <small>
        ({number(count)} نظر{sample ? " نمونه" : ""})
      </small>
    </span>
  );
}
export default function ReviewFeed({
  rows,
  title = "نظرات کاربران",
  emptyMessage = "پس از دریافت خدمات، از بخش سفارشات تجربه ات را بنویس.",
}: {
  rows: PublicReview[];
  title?: string;
  emptyMessage?: string;
}) {
  const avg = rows.length
    ? rows.reduce((s, r) => s + r.stars, 0) / rows.length
    : 0;
  return (
    <section className="mx-club-reviews">
      <header>
        <h3>{title}</h3>
        <RatingSummary rating={Number(avg.toFixed(1))} count={rows.length} />
      </header>
      {!rows.length ? (
        <div className="mx-empty mx-reviews-empty">
          <Icon name="reviews" size={38} />
          <h3>هنوز نظری ثبت نشده</h3>
          <p>{emptyMessage}</p>
        </div>
      ) : (
        rows.map((r) => (
          <article className="mx-review-item" key={r.id}>
            <header>
              <strong>{r.name}</strong>
              <div className="mx-review-score-status">
                <span className="mx-review-stars">
                  <Icon name="star" size={15} />
                  {number(r.stars)} از ۵
                </span>
              </div>
            </header>
            {r.verified && (
              <span className="mx-review-verified">
                <Icon name="check" size={13} />
                رزرو تاییدشده
              </span>
            )}
            {r.comment && <p>{r.comment}</p>}
            {r.reply && (
              <div className="mx-review-reply">
                <strong>پاسخ سالن</strong>
                <p>{r.reply}</p>
              </div>
            )}
          </article>
        ))
      )}
    </section>
  );
}
