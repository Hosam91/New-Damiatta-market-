import { createBrowserClient } from "@supabase/ssr";
import { supabaseKey, supabaseUrl } from "@/lib/env";
import type { Database } from "@/types/database";

/** Browser client. Used by the admin form to upload images (Storage policies apply). */
export const createClient = () => createBrowserClient<Database>(supabaseUrl(), supabaseKey());
