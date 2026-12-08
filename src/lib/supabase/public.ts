import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseKey, supabaseUrl } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Always anonymous, even when an admin is signed in, so public pages
 * can never show drafts or other admin-only data.
 */
export const publicClient = () =>
  createClient<Database>(supabaseUrl(), supabaseKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
