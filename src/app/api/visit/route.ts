import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { publicClient } from "@/lib/supabase/public";
import { isUuid } from "@/lib/uuid";

/** Crawlers, link-preview fetchers and monitors are not visitors. */
const BOT =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|headless|lighthouse|monitor|curl|wget|python|node-fetch|axios/i;

/**
 * Records one public page view. The visitor is a one-way hash of the Cairo day, IP and browser,
 * so the same person counts once per day and no IP address is ever stored.
 * VISIT_SALT (any long random text, set on the host) makes the hash impossible to reverse by
 * guessing IPs; without it the fixed fallback still keeps raw IPs out of the database.
 */
export async function POST(request: NextRequest) {
  const agent = request.headers.get("user-agent") ?? "";
  if (!agent || BOT.test(agent)) return new Response(null, { status: 204 });

  let path = "";
  try {
    const body = (await request.json()) as { path?: unknown };
    if (typeof body.path === "string") path = body.path.slice(0, 200);
  } catch {
    return new Response(null, { status: 400 });
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "";
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());
  const salt = process.env.VISIT_SALT || "damietta-market-visits";
  const visitor = createHash("sha256")
    .update(`${salt}|${day}|${ip}|${agent}`)
    .digest("hex")
    .slice(0, 32);

  const productId = path.match(/^\/products\/([0-9a-f-]{36})$/)?.[1];
  // Statistics must never break a page: failures are ignored.
  await publicClient()
    .rpc("record_visit", {
      p_visitor: visitor,
      p_product_id: productId && isUuid(productId) ? productId : null,
    })
    .then(
      () => undefined,
      () => undefined,
    );
  return new Response(null, { status: 204 });
}
