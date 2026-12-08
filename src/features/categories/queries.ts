import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export async function listCategories(supabase: SupabaseClient<Database>) {
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, slug, description")
    .order("name");
  if (error) throw error;
  return data;
}

export async function listCategoriesWithCounts(supabase: SupabaseClient<Database>) {
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, slug, description, products(count)")
    .order("name");
  if (error) throw error;
  return data.map(({ products, ...category }) => ({
    ...category,
    productCount: products[0]?.count ?? 0,
  }));
}
