import "server-only";
import type { createClient } from "@/lib/supabase/server";

type AdminClient = Awaited<ReturnType<typeof createClient>>;

export const STATS_DAYS = 30;

export async function getVisitStats(supabase: AdminClient) {
  const [days, top] = await Promise.all([
    supabase.rpc("visit_stats", { p_days: STATS_DAYS }),
    supabase.rpc("top_viewed_products", { p_days: STATS_DAYS, p_limit: 10 }),
  ]);
  if (days.error) throw days.error;
  if (top.error) throw top.error;

  const sum = (list: typeof days.data, key: "visitors" | "views") =>
    list.reduce((total, row) => total + row[key], 0);
  return {
    days: days.data,
    topProducts: top.data,
    today: days.data.at(-1)?.visitors ?? 0,
    week: sum(days.data.slice(-7), "visitors"),
    month: sum(days.data, "visitors"),
    monthViews: sum(days.data, "views"),
  };
}
