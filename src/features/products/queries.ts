import "server-only";
import { cache } from "react";
import { searchPatterns } from "@/lib/arabic";
import type { City } from "@/lib/cities";
import { pageRange } from "@/lib/pagination";
import { publicClient } from "@/lib/supabase/public";
import type { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";
import type { ProductStatus } from "@/types/database";

export const PUBLIC_PAGE_SIZE = 24;
export const ADMIN_PAGE_SIZE = 20;

const CARD_COLUMNS =
  "id, title, price, is_negotiable, condition, area, city, status, source, source_url, categories(name), product_images(thumbnail_path, display_order, created_at)";

/** PostgREST code returned when the requested page is past the last row. */
const OUT_OF_RANGE = "PGRST103";

export async function listPublicProducts(options: {
  search: string;
  categoryId: string | null;
  city: City | null;
  page: number;
}) {
  let query = publicClient()
    .from("products")
    .select(CARD_COLUMNS, { count: "exact" })
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .order("id")
    .order("display_order", { referencedTable: "product_images" })
    .order("created_at", { referencedTable: "product_images" })
    .limit(1, { referencedTable: "product_images" });

  if (options.categoryId) query = query.eq("category_id", options.categoryId);
  if (options.city) query = query.eq("city", options.city);
  for (const pattern of searchPatterns(options.search)) {
    query = query.ilike("title_normalized", pattern);
  }

  const { data, count, error } = await query.range(...pageRange(options.page, PUBLIC_PAGE_SIZE));
  if (error?.code === OUT_OF_RANGE) return { products: [], total: 0, outOfRange: true };
  if (error) throw error;
  return { products: data, total: count ?? 0, outOfRange: false };
}

export type ProductCardData = Awaited<ReturnType<typeof listPublicProducts>>["products"][number];

/** Cached per request so the page and its metadata share one query. */
export const getPublicProduct = cache(async (id: string) => {
  if (!isUuid(id)) return null;
  const { data, error } = await publicClient()
    .from("products")
    .select(
      "id, title, description, price, is_negotiable, condition, area, city, status, source_url, categories(id, name), product_images(id, storage_path, thumbnail_path, display_order, created_at), product_contacts(contact_name, contact_phone, contact_whatsapp)",
    )
    .eq("id", id)
    .in("status", ["published", "sold"])
    .order("display_order", { referencedTable: "product_images" })
    .order("created_at", { referencedTable: "product_images" })
    .maybeSingle();
  if (error) throw error;
  return data;
});

type AdminClient = Awaited<ReturnType<typeof createClient>>;

export async function listAdminProducts(
  supabase: AdminClient,
  options: {
    search: string;
    categoryId: string | null;
    status: ProductStatus | null;
    page: number;
  },
) {
  let query = supabase
    .from("products")
    .select(CARD_COLUMNS, { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id")
    .order("display_order", { referencedTable: "product_images" })
    .order("created_at", { referencedTable: "product_images" })
    .limit(1, { referencedTable: "product_images" });

  if (options.categoryId) query = query.eq("category_id", options.categoryId);
  if (options.status) query = query.eq("status", options.status);
  for (const pattern of searchPatterns(options.search)) {
    query = query.ilike("title_normalized", pattern);
  }

  const { data, count, error } = await query.range(...pageRange(options.page, ADMIN_PAGE_SIZE));
  if (error?.code === OUT_OF_RANGE) return { products: [], total: 0 };
  if (error) throw error;
  return { products: data, total: count ?? 0 };
}

export async function getAdminProduct(supabase: AdminClient, id: string) {
  if (!isUuid(id)) return null;
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, title, description, price, is_negotiable, condition, area, city, category_id, status, source, source_url, product_images(id, thumbnail_path, display_order, created_at), product_contacts(contact_name, contact_phone, contact_whatsapp)",
    )
    .eq("id", id)
    .order("display_order", { referencedTable: "product_images" })
    .order("created_at", { referencedTable: "product_images" })
    .maybeSingle();
  if (error) throw error;
  return data;
}

export type AdminProduct = NonNullable<Awaited<ReturnType<typeof getAdminProduct>>>;
