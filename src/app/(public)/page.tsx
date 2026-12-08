import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Pagination } from "@/components/ui/Pagination";
import { listCategories } from "@/features/categories/queries";
import { ProductCard } from "@/features/products/components/ProductCard";
import { SearchBox } from "@/features/products/components/SearchBox";
import { listPublicProducts, PUBLIC_PAGE_SIZE } from "@/features/products/queries";
import { t } from "@/i18n";
import { firstParam, parsePage } from "@/lib/pagination";
import { publicClient } from "@/lib/supabase/public";

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const query = await searchParams;
  const search = (firstParam(query.q) ?? "").slice(0, 80);
  const slug = firstParam(query.category) ?? "";
  const page = parsePage(firstParam(query.page));

  const categories = await listCategories(publicClient());
  const category = categories.find((item) => item.slug === slug) ?? null;
  const { products, total, outOfRange } = await listPublicProducts({
    search,
    categoryId: category?.id ?? null,
    page,
  });

  const params: Record<string, string> = {};
  if (search) params.q = search;
  if (category) params.category = category.slug;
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
  const categoryHref = (target?: string) => {
    const next = new URLSearchParams();
    if (search) next.set("q", search);
    if (target) next.set("category", target);
    return next.size ? `/?${next}` : "/";
  };

  return (
    <>
      <h1 className="sr-only">{t.site.name}</h1>
      <Suspense>
        <SearchBox />
      </Suspense>
      <nav aria-label={t.product.categories} className="mt-1 flex gap-2 overflow-x-auto pb-2">
        {chip(categoryHref(), t.common.all, !category)}
        {categories.map((item) =>
          chip(categoryHref(item.slug), item.name, item.id === category?.id),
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
