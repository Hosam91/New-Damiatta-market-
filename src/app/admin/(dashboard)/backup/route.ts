import { requireAdmin } from "@/features/auth/guard";

const TABLES = [
  "categories",
  "products",
  "product_contacts",
  "product_images",
  "site_settings",
] as const;

/** Downloads all table data as JSON. Image files are not included. */
export async function GET() {
  const supabase = await requireAdmin();
  const backup: Record<string, unknown[]> = {};

  for (const table of TABLES) {
    const rows: unknown[] = [];
    // The API returns at most 1000 rows per request.
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from(table)
        .select("*")
        .order(table === "product_contacts" ? "product_id" : "id")
        .range(from, from + 999);
      if (error) return new Response("Backup failed", { status: 500 });
      rows.push(...data);
      if (data.length < 1000) break;
    }
    backup[table] = rows;
  }

  const date = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(backup, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="backup-${date}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
