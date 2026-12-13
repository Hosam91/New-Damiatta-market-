import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";
import { publicClient } from "@/lib/supabase/public";

export const dynamic = "force-dynamic";

/** Supabase returns at most 1,000 rows per request, so products are read in pages. */
const PAGE = 1000;
/** Far below the 50,000 URLs a single sitemap may hold. */
const MAX_PRODUCTS = 20_000;

async function publishedProducts() {
  const products = [];
  for (let from = 0; from < MAX_PRODUCTS; from += PAGE) {
    const { data, error } = await publicClient()
      .from("products")
      .select("id, updated_at, city, categories(slug)")
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw error;
    products.push(...data);
    if (data.length < PAGE) break;
  }
  return products;
}

/** Home, categories and cities that have listings, and published products (newest first). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const data = await publishedProducts();

  const base = siteUrl();
  const slugs = new Set(data.flatMap((product) => product.categories?.slug ?? []));
  const cities = new Set(data.flatMap((product) => product.city ?? []));
  return [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    { url: `${base}/sell`, changeFrequency: "monthly" },
    ...[...slugs].map((slug) => ({ url: `${base}/?category=${slug}` })),
    ...[...cities].map((city) => ({ url: `${base}/?city=${city}` })),
    ...data.map((product) => ({
      url: `${base}/products/${product.id}`,
      lastModified: product.updated_at,
    })),
  ];
}
