import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";
import { publicClient } from "@/lib/supabase/public";

export const dynamic = "force-dynamic";

/** Home, categories that have listings, and published products (newest 1000). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { data, error } = await publicClient()
    .from("products")
    .select("id, updated_at, categories(slug)")
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .limit(1000);
  if (error) throw error;

  const base = siteUrl();
  const slugs = new Set(data.flatMap((product) => product.categories?.slug ?? []));
  return [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    { url: `${base}/sell`, changeFrequency: "monthly" },
    ...[...slugs].map((slug) => ({ url: `${base}/?category=${slug}` })),
    ...data.map((product) => ({
      url: `${base}/products/${product.id}`,
      lastModified: product.updated_at,
    })),
  ];
}
