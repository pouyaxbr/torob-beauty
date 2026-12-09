"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "./icon";
import { ProductSkeleton } from "./loading";
import {beautyProductGroups} from "../../lib/beauty/products";
import type {Audience,BeautyCategory} from "../../lib/beauty/catalog";
import type { TorobProduct } from "../../lib/beauty-crawler/torob-products";

function ProductRow({ category, label, beauty, audience, query }: {
  beauty: BeautyCategory;
  audience: Audience;
  category: string;
  label: string;
  query: string;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const [products, setProducts] = useState<TorobProduct[]>([]);
  const [status, setStatus] = useState("loading");
  const [attempt, setAttempt] = useState(0);
  const source = "https://torob.com/search/?query=" + encodeURIComponent(query);
  useEffect(() => {
    const controller = new AbortController();
    setProducts([]);
    setStatus("loading");
    fetch(`/api/equipment?beauty=${beauty}&audience=${audience}&category=${category}`, {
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
  }, [beauty, audience, category, attempt]);
  return (
    <section className="product-carousel" aria-label={query}>
      <div className="section-heading">
        <h3>
          {label}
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
export default function RelatedProducts({ beauty, audience }: { beauty: BeautyCategory; audience: Audience }) {
  return (
    <section className="integrated-equipment" aria-label="خرید ملزومات زیبایی">
      <h2>ملزومات زیبایی مرتبط</h2>
      {beautyProductGroups(beauty, audience).map(item => (
        <ProductRow key={beauty + audience + item.id} beauty={beauty} audience={audience}
          category={item.id} label={item.label} query={item.query} />
      ))}
    </section>
  );
}
