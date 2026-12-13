import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { JsonLd } from "@/components/ui/JsonLd";
import { Pagination } from "@/components/ui/Pagination";
import { listCategories } from "@/features/categories/queries";
import { ProductCard } from "@/features/products/components/ProductCard";
import { SearchBox } from "@/features/products/components/SearchBox";
import { listPublicProducts, PUBLIC_PAGE_SIZE } from "@/features/products/queries";
import { t } from "@/i18n";
import { siteUrl } from "@/lib/env";
import { CITIES, findCity } from "@/lib/cities";
import { firstParam, parsePage } from "@/lib/pagination";
import { publicClient } from "@/lib/supabase/public";
import { defaultShareImage } from "@/lib/share";

/** "Furniture - used for sale in Damietta", narrowed to a city when one is chosen. */
function heading(categoryName?: string, cityName?: string) {
  if (categoryName && cityName) return `${categoryName} مستعمل للبيع في ${cityName}`;
  if (categoryName) return `${categoryName} - ${t.seo.categorySuffix}`;
  if (cityName) return `${t.seo.cityPrefix} ${cityName}`;
  return null;
}

/** Each category, city and page is its own indexable URL; search results are not indexed. */
export async function generateMetadata({ searchParams }: PageProps<"/">): Promise<Metadata> {
  const query = await searchParams;
  const slug = firstParam(query.category) ?? "";
  const page = parsePage(firstParam(query.page));
  const categories = slug ? await listCategories(publicClient()) : [];
  const category = categories.find((item) => item.slug === slug);
  const city = findCity(firstParam(query.city));

  const params = new URLSearchParams();
  if (category) params.set("category", category.slug);
  if (city) params.set("city", city.slug);
  if (page > 1) params.set("page", String(page));

  const base = heading(category?.name, city?.name) ?? t.seo.homeTitle;
  const title = page > 1 ? `${base} - ${t.seo.page} ${page}` : base;
  const description = category?.description
    ? category.description
    : category || city
      ? `${base}. ${t.seo.categoryIntro}`
      : t.site.description;
  const url = params.size ? `/?${params}` : "/";

  return {
    title: { absolute: category || city ? `${title} | ${t.site.name}` : title },
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: t.site.name,
      locale: "ar_EG",
      type: "website",
      images: [defaultShareImage],
    },
    robots: firstParam(query.q) ? { index: false, follow: true } : undefined,
  };
}

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const query = await searchParams;
  const search = (firstParam(query.q) ?? "").slice(0, 80);
  const slug = firstParam(query.category) ?? "";
  const page = parsePage(firstParam(query.page));

  const categories = await listCategories(publicClient());
  const category = categories.find((item) => item.slug === slug) ?? null;
  const city = findCity(firstParam(query.city));
  const { products, total, outOfRange } = await listPublicProducts({
    search,
    categoryId: category?.id ?? null,
    city: city?.slug ?? null,
    page,
  });

  const params: Record<string, string> = {};
  if (search) params.q = search;
  if (category) params.category = category.slug;
  if (city) params.city = city.slug;
  if (outOfRange) redirect(`/?${new URLSearchParams(params)}`);

  const chip = (href: string, label: string, active: boolean) => (
    <Link
      key={href}
      href={href}
      scroll={false}
      aria-current={active ? "page" : undefined}
      className="border-border bg-surface aria-[current=page]:bg-primary aria-[current=page]:text-on-primary aria-[current=page]:border-primary shrink-0 rounded-full border px-4 py-2 text-sm font-bold"
    >
      {label}
    </Link>
  );
  /** A filter link keeps the search and the other filter, and returns to page 1. */
  const filterHref = (change: { category?: string | null; city?: string | null }) => {
    const next = new URLSearchParams();
    if (search) next.set("q", search);
    const categorySlug = change.category === undefined ? category?.slug : change.category;
    const citySlug = change.city === undefined ? city?.slug : change.city;
    if (categorySlug) next.set("category", categorySlug);
    if (citySlug) next.set("city", citySlug);
    return next.size ? `/?${next}` : "/";
  };

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: t.site.name,
          alternateName: t.seo.heading,
          url: `${siteUrl()}/`,
          inLanguage: "ar-EG",
        }}
      />
      <header className="mb-4">
        <h1 className="text-primary text-xl font-extrabold">
          {heading(category?.name, city?.name) ?? t.seo.heading}
        </h1>
        <p className="text-muted text-sm">
          {category?.description || (category || city ? t.seo.categoryIntro : t.seo.intro)}
        </p>
      </header>
      <Suspense>
        <SearchBox />
      </Suspense>
      <nav aria-label={t.product.categories} className="mt-1 flex gap-2 overflow-x-auto pb-2">
        {chip(filterHref({ category: null }), t.common.all, !category)}
        {categories.map((item) =>
          chip(filterHref({ category: item.slug }), item.name, item.id === category?.id),
        )}
      </nav>
      <nav aria-label={t.product.cities} className="mt-1 flex gap-2 overflow-x-auto pb-2">
        {chip(filterHref({ city: null }), t.product.allCities, !city)}
        {CITIES.map((item) =>
          chip(filterHref({ city: item.slug }), item.name, item.slug === city?.slug),
        )}
      </nav>

      <p className="text-muted my-3 text-sm">
        {t.product.resultsCount}: {total}
      </p>

      {products.length === 0 ? (
        <p className="card text-muted p-10 text-center">{t.product.empty}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {products.map((product, index) => (
            <li key={product.id}>
              <ProductCard product={product} eager={index < 4} />
            </li>
          ))}
        </ul>
      )}

      <Pagination
        page={page}
        total={total}
        pageSize={PUBLIC_PAGE_SIZE}
        basePath="/"
        params={params}
      />
    </>
  );
}
