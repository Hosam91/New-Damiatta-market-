import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export async function getAdminWhatsapp(supabase: SupabaseClient<Database>) {
  const { data, error } = await supabase
    .from("site_settings")
    .select("admin_whatsapp")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw error;
  return data?.admin_whatsapp ?? null;
}
