import brand from "../../../docs/assets/torob-beauty.svg";
import mono from "../../../docs/assets/torob-beauty-mono.svg";
export function BrandLoader({
  label = "در حال دریافت اطلاعات",
}: {
  label?: string;
}) {
  return (
    <div className="brand-loader" role="status">
      <span className="brand-loader-track" aria-hidden="true">
        <img
          className="loader-light"
          src={brand.src}
          alt=""
          width="40"
          height="40"
        />
        <img
          className="loader-dark"
          src={mono.src}
          alt=""
          width="40"
          height="40"
        />
      </span>
      <span>{label}</span>
    </div>
  );
}
export function SummarySkeleton() {
  return (
    <div className="summary-skeleton" role="status">
      <span className="sr-only">در حال دریافت سانس ها</span>
      <i className="skeleton-block" />
      <i className="skeleton-block" />
    </div>
  );
}
export function ProductSkeleton() {
  return (
    <div
      className="product-rail"
      role="status"
      aria-label="در حال دریافت محصولات"
    >
      <span className="sr-only">در حال دریافت محصولات از ترب</span>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <div
          className="equipment-product product-skeleton"
          key={i}
          aria-hidden="true"
        >
          <div className="skeleton-block skeleton-product-image" />
          <div className="skeleton-product-title">
            <i className="skeleton-block" />
            <i className="skeleton-block" />
          </div>
          <i className="skeleton-block skeleton-product-price" />
        </div>
      ))}
    </div>
  );
}
export function ResultsSkeleton() {
  return (
    <div className="results-loading">
      <BrandLoader label="در حال دریافت باشگاه ها و سانس ها" />
      <div className="venue-list" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <div className="venue-skeleton" key={i}>
            <div className="skeleton-block" />
            <section>
              <i className="skeleton-block" />
              <i className="skeleton-block" />
              <i className="skeleton-block" />
            </section>
            <footer className="skeleton-block" />
          </div>
        ))}
      </div>
    </div>
  );
}
