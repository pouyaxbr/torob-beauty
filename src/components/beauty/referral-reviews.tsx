"use client";
import { useEffect, useState } from "react";
import { number } from "../../lib/booking/catalog";
import { RatingSummary } from "../mixin/review-feed";

type PlacesResult = {
  status: string;
  place?: {
    rating?: number;
    userRatingCount?: number;
    googleMapsUri?: string;
    attributions?: {provider:string; providerUri?:string}[];
    reviews?: {name?:string; rating?:number; text?:{text?:string}; googleMapsUri?:string; authorAttribution?:{displayName?:string;uri?:string;photoUri?:string}}[];
  };
};

export default function ReferralReviews({id, name, rating, count}: {id:string; name:string; rating:number; count:number}) {
  const [result, setResult] = useState<PlacesResult>();
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    const controller = new AbortController();
    fetch("/api/referral-reviews?id=" + encodeURIComponent(id), {signal:controller.signal})
      .then(response => response.json())
      .then(setResult)
      .catch(() => { if (!controller.signal.aborted) setResult({status:"unavailable"}); });
    return () => controller.abort();
  }, [id]);
  const place = result?.place;
  const reviews = place?.reviews?.filter(review => review.googleMapsUri && review.authorAttribution?.displayName).slice(0,5) ?? [];
  const googleMaps = place?.googleMapsUri ?? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(name + " تهران");
  return <section className="route-explanation referral-reviews">
    {place ? <>
      <h3 dir="ltr">Google Maps</h3>
      <p>{place.rating ? `امتیاز ${number(place.rating)} از ۵ (${number(place.userRatingCount || 0)} امتیاز)` : "بدون امتیاز"}</p>
      {!!reviews.length && <p>نظرها بر اساس ارتباط مرتب شده‌اند.</p>}
      {reviews.map(review => <article key={review.name} className="route-explanation">
        {review.authorAttribution?.photoUri && <img src={review.authorAttribution.photoUri} alt="" width={24} height={24} referrerPolicy="no-referrer"/>}
        {review.authorAttribution?.uri
          ? <a href={review.authorAttribution.uri} target="_blank" rel="noreferrer">{review.authorAttribution.displayName}</a>
          : <strong>{review.authorAttribution?.displayName}</strong>}
        {review.rating && <p>{number(review.rating)} از ۵</p>}
        {review.text?.text && <p>{review.text.text}</p>}
        {review.googleMapsUri && <a href={review.googleMapsUri} target="_blank" rel="noreferrer">این نظر در Google Maps</a>}
      </article>)}
      {place.attributions?.map(item => item.providerUri
        ? <a key={item.provider} href={item.providerUri} target="_blank" rel="noreferrer">{item.provider}</a>
        : <small key={item.provider}>{item.provider}</small>)}
    </> : <>
      <RatingSummary rating={rating} count={count}/>
      {result?.status === "not_configured" && <p>کلید Google Places برای پیش‌نمایش لوکال تنظیم نشده است.</p>}
    </>}
    <a className="text-button" href={googleMaps} target="_blank" rel="noreferrer">مشاهده در Google Maps ↗</a>
  </section>;
}
