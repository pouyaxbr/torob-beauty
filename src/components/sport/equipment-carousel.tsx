"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "./icon";
import { ProductSkeleton } from "./loading";
import {beautyProductGroups} from "../../lib/beauty/products";
import type {Audience,BeautyCategory} from "../../lib/beauty/catalog";
import type { Sport } from "../../lib/sport/catalog";
import type { EquipmentProduct } from "../../lib/sport/equipment";
const categories = [
  ["racket", "راکت"],
  ["ball", "توپ"],
  ["shoe", "کفش"],
  ["clothing", "لباس"],
  ["accessories", "لوازم جانبی"],
];
function Row({
  sport,
  category,
  label,
  beauty,
  audience,
  queryOverride,
}: {
  sport?: Sport;
  beauty?:BeautyCategory;
  audience?:Audience;
  queryOverride?:string;
  category: string;
  label: string;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const [products, setProducts] = useState<EquipmentProduct[]>([]);
  const [status, setStatus] = useState("loading");
  const [attempt, setAttempt] = useState(0);
  const query = queryOverride ||
    (category === "clothing"
      ? "تیشرت"
      : category === "accessories"
        ? "اورگریپ"
        : label) +
    " " +
    (sport === "tennis" ? "تنیس" : "پدل");
  const source = "https://torob.com/search/?query=" + encodeURIComponent(query);
  useEffect(() => {
    const controller = new AbortController();
    setProducts([]);
    setStatus("loading");
    fetch(beauty ? `/api/equipment?beauty=${beauty}&audience=${audience}&category=${category}` : `/api/equipment?sport=${sport}&category=${category}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const data = await r.json();
        setProducts(data.products);
        setStatus("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("error");
      });
    return () => controller.abort();
  }, [sport, beauty, audience, category, attempt]);
  return (
    <section className="product-carousel" aria-label={query}>
      <div className="section-heading">
        <h3>
          {label} {!beauty && (sport === "tennis" ? "تنیس" : "پدل")}
        </h3>
        <div className="slider-controls">
          <button
            className="icon-button"
            aria-label={"محصولات قبلی " + label}
            onClick={() =>
              rail.current?.scrollBy({ left: 350, behavior: "smooth" })
            }
          >
            <Icon name="chevron" size={18} />
          </button>
          <button
            className="icon-button"
            aria-label={"محصولات بعدی " + label}
            onClick={() =>
              rail.current?.scrollBy({ left: -350, behavior: "smooth" })
            }
          >
            <Icon
              name="chevron"
              size={18}
              style={{ transform: "rotate(180deg)" }}
            />
          </button>
        </div>
      </div>
      {status === "loading" ? (
        <ProductSkeleton />
      ) : status === "error" ? (
        <div className="catalog-status" role="status">
          محصولات ترب فعلا در دسترس نیستند.{" "}
          <button
            className="text-button"
            onClick={() => setAttempt(attempt + 1)}
          >
            تلاش دوباره
          </button>
        </div>
      ) : products.length === 0 ? (
        <p className="catalog-status">
          محصول مرتبطی پیدا نشد؛ می توانی جستجو را در ترب ادامه بدهی.
        </p>
      ) : (
        <div className="product-rail" ref={rail}>
          {products.map((product) => (
            <a
              key={product.id}
              className="equipment-product"
              href={product.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <div className="product-image-loading skeleton-block">
                <img
                  src={product.image}
                  alt=""
                  loading="lazy"
                  onLoad={(e) =>
                    e.currentTarget.parentElement?.classList.add("is-loaded")
                  }
                  onError={(e) => {
                    e.currentTarget.style.visibility = "hidden";
                    e.currentTarget.parentElement?.classList.add("is-loaded");
                  }}
                />
              </div>
              <strong>{product.title}</strong>
              <span>{product.priceText}</span>
            </a>
          ))}
        </div>
      )}
      <div className="carousel-footer">
        {" "}
        <a
          className="text-button"
          href={source}
          target="_blank"
          rel="noopener noreferrer"
        >
          مشاهده همه محصولات <Icon name="external" size={14} />
        </a>
      </div>
    </section>
  );
}
export default function EquipmentCarousel({ sport, beauty, audience="women" }: { sport?: Sport; beauty?:BeautyCategory; audience?:Audience }) {
  return (
    <section className="integrated-equipment" aria-label="خرید تجهیزات">
      <h2>{beauty ? "ملزومات زیبایی مرتبط" : "تجهیزات ورزشی مرتبط"}</h2>
      {beauty ? beautyProductGroups(beauty,audience).map(item=><Row key={beauty+audience+item.id} beauty={beauty} audience={audience} category={item.id} label={item.label} queryOverride={item.query}/>) : categories.map(([category, label]) => (
        <Row
          key={sport + category}
          sport={sport}
          category={category}
          label={label}
        />
      ))}
    </section>
  );
}
