import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUBMISSION_BUCKET } from "@/lib/storage";
import type { Database } from "@/types/database";

export async function listPendingSubmissions(supabase: SupabaseClient<Database>) {
  const { data, error } = await supabase
    .from("submissions")
    .select(
      "id, title, description, price, is_negotiable, condition, area, city, categories(name), contact_name, contact_phone, contact_whatsapp, created_at, submission_images(id, thumbnail_path, display_order)",
    )
    .eq("status", "pending")
    .order("created_at")
    .order("display_order", { referencedTable: "submission_images" });
  if (error) throw error;
  return data;
}

export type PendingSubmission = Awaited<ReturnType<typeof listPendingSubmissions>>[number];

/** Short-lived signed URLs: the submission-images bucket is private until approval. */
export async function signSubmissionThumbnails(
  supabase: SupabaseClient<Database>,
  paths: string[],
) {
  if (paths.length === 0) return new Map<string, string>();
  const { data, error } = await supabase.storage
    .from(SUBMISSION_BUCKET)
    .createSignedUrls(paths, 300);
  if (error) return new Map<string, string>();
  const pairs: [string, string][] = [];
  for (const item of data) {
    if (item.path && item.signedUrl) pairs.push([item.path, item.signedUrl]);
  }
  return new Map(pairs);
}
