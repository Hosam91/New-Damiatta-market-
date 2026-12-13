// Imports active Dubizzle listings in Damietta Governorate into the products table.
//
//   npm run import:dubizzle             import and publish
//   npm run import:dubizzle -- --dry    fetch and map only, write nothing
//
// Settings are read from the environment, then from .env.local and scripts/.env.local:
//   NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
//   IMPORT_EMAIL, IMPORT_PASSWORD        an admin account used only by this script
//   DUBIZZLE_ES_USER, DUBIZZLE_ES_PASS   the search credentials Dubizzle's own site uses
//
// Each run re-reads every listing (about 2,000), so prices and details stay current.
// New listings are published; an admin's hide/show choice is never overridden. Listings
// that disappeared from Dubizzle are hidden, but only after a complete run.

import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const SOURCE = "dubizzle";
const SEARCH_URL = "https://search.olx.com.eg/_msearch";
const SEARCH_INDEX = "olx-eg-production-ads-ar";
const DAMIETTA = "1-73"; // Dubizzle location externalID of Damietta Governorate (level 1)
const PAGE_SIZE = 200;
const MAX_IMAGES = 6;
/** A run that sees fewer listings than this share of those published is treated as broken. */
const MIN_SEEN_SHARE = 0.7;

const SKIPPED_TOP = ["properties", "services", "jobs"];
const SKIPPED_SUB = ["mobile-numbers", "cars-for-rent"];

/** Dubizzle top-level category slug → our category slug; SUB_CATEGORIES overrides by subcategory. */
const TOP_CATEGORIES = {
  "mobile-phones-tablets-accessories-numbers": "mobiles",
  "electronics-home-appliances": "appliances",
  vehicles: "vehicles",
  "home-furniture-decor": "furniture",
  "fashion-beauty": "fashion",
  "kids-babies": "kids",
};
const SUB_CATEGORIES = {
  "computers-accessories": "computers",
  bicycles: "sports",
  "sports-equipment": "sports",
};
const FALLBACK_CATEGORY = "other";

/** Our city slugs are Dubizzle's level-2 location slugs (see src/lib/cities.ts). */
const CITIES = new Set([
  "new-damietta",
  "damietta-city",
  "ras-al-bar",
  "kafr-saad",
  "fareskour",
  "kafr-al-bateekh",
  "zarqa",
  "ezbet-al-burj",
  "saro",
  "mit-abughalb",
  "markaz-el-rodah",
]);

// ---------- settings ----------

function loadEnvFile(path) {
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return;
  }
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!match || process.env[match[1]] !== undefined) continue;
    process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, "$2");
  }
}

loadEnvFile(new URL("../.env.local", import.meta.url));
loadEnvFile(new URL("./.env.local", import.meta.url));

function setting(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing setting: ${name}`);
  return value;
}

// ---------- Dubizzle ----------

async function search(body) {
  const auth = Buffer.from(
    `${setting("DUBIZZLE_ES_USER")}:${setting("DUBIZZLE_ES_PASS")}`,
  ).toString("base64");
  const response = await fetch(SEARCH_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-ndjson",
      Origin: "https://www.dubizzle.com.eg",
      Referer: "https://www.dubizzle.com.eg/",
    },
    body: `${JSON.stringify({ index: SEARCH_INDEX })}\n${JSON.stringify(body)}\n`,
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Dubizzle search failed: HTTP ${response.status}`);
  const result = (await response.json()).responses?.[0];
  // _msearch answers 200 even when the query itself failed.
  if (!result || result.error) {
    throw new Error(`Dubizzle search failed: ${JSON.stringify(result?.error ?? "no response")}`);
  }
  return result.hits;
}

/** Every active listing in Damietta outside the skipped categories, newest first. */
async function* fetchListings() {
  let after;
  for (;;) {
    const hits = await search({
      size: PAGE_SIZE,
      track_total_hits: false,
      query: {
        bool: {
          filter: [{ term: { "location.externalID": DAMIETTA } }, { term: { state: "active" } }],
          must_not: [
            { terms: { "category.lvl0.slug": SKIPPED_TOP } },
            { terms: { "category.lvl1.slug": SKIPPED_SUB } },
          ],
        },
      },
      sort: [{ createdAt: { order: "desc" } }, { id: { order: "desc" } }],
      ...(after && { search_after: after }),
      _source: [
        "externalID",
        "slug",
        "title",
        "description",
        "createdAt",
        "extraFields.price",
        "extraFields.price_type",
        "formattedExtraFields",
        "category",
        "location",
        "photos",
        "coverPhoto",
      ],
    });
    if (hits.hits.length === 0) return;
    for (const hit of hits.hits) yield hit._source;
    if (hits.hits.length < PAGE_SIZE) return;
    after = hits.hits.at(-1).sort;
  }
}

// ---------- mapping ----------

const clean = (value) =>
  String(value ?? "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const imageLink = (id, size) => `https://images.dubizzle.com.eg/thumbnails/${id}-${size}.jpeg`;

function categorySlug(listing) {
  const levels = Object.fromEntries((listing.category ?? []).map((c) => [c.level, c.slug]));
  return SUB_CATEGORIES[levels[1]] ?? TOP_CATEGORIES[levels[0]] ?? FALLBACK_CATEGORY;
}

function condition(listing) {
  const field = (listing.formattedExtraFields ?? []).find((f) => f.attribute === "new_used");
  return field?.formattedValue_l1 === "New" ? "like_new" : "good";
}

function area(listing) {
  const names = (listing.location ?? [])
    .filter((place) => place.level >= 2)
    .sort((a, b) => a.level - b.level)
    .map((place) => clean(place.name))
    .filter(Boolean);
  const value = names.slice(0, 2).join(" - ").slice(0, 80).trim();
  return value.length >= 2 ? value : "دمياط";
}

function city(listing) {
  const slug = (listing.location ?? []).find((place) => place.level === 2)?.slug;
  return CITIES.has(slug) ? slug : null;
}

function images(listing) {
  const photos = (listing.photos ?? []).length > 0 ? listing.photos : [listing.coverPhoto];
  return photos
    .filter((photo) => photo?.id)
    .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))
    .slice(0, MAX_IMAGES)
    .map((photo) => ({
      full: imageLink(photo.id, "800x600"),
      thumb: imageLink(photo.id, "400x300"),
    }));
}

/** Returns the row for import_listings, or null when the listing cannot meet our rules. */
function toListing(listing, categoryIds) {
  const id = String(listing.externalID ?? "");
  const title = clean(listing.title).replace(/\s+/g, " ").slice(0, 120).trim();
  if (!/^\d+$/.test(id) || title.length < 3) return null;

  const description = clean(listing.description).slice(0, 4000).trim();
  const price = Number(listing.extraFields?.price);
  const slug = clean(listing.slug);

  return {
    source_id: id,
    source_url: `https://www.dubizzle.com.eg/ad/${encodeURIComponent(slug)}-ID${id}.html`,
    title,
    description: description.length >= 3 ? description : title,
    price: price > 0 && price < 100_000_000 ? Math.round(price * 100) / 100 : null,
    is_negotiable: ["negotiable", "arranged"].includes(listing.extraFields?.price_type),
    condition: condition(listing),
    area: area(listing),
    city: city(listing),
    category_id: categoryIds.get(categorySlug(listing)),
    published_at: listing.createdAt ? new Date(listing.createdAt * 1000).toISOString() : null,
    images: images(listing),
  };
}

// ---------- run ----------

async function main() {
  const dry = process.argv.includes("--dry");
  const startedAt = new Date();
  const supabase = createClient(
    setting("NEXT_PUBLIC_SUPABASE_URL"),
    setting("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  if (!dry) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: setting("IMPORT_EMAIL"),
      password: setting("IMPORT_PASSWORD"),
    });
    if (error) throw new Error(`Sign-in failed: ${error.message}`);
    const admin = await supabase
      .from("admins")
      .select("user_id")
      .eq("user_id", data.user.id)
      .maybeSingle();
    if (!admin.data) throw new Error("The import account is not in the admins table.");
  }

  const categories = await supabase.from("categories").select("id, slug");
  if (categories.error) throw categories.error;
  const categoryIds = new Map(categories.data.map((c) => [c.slug, c.id]));
  const needed = new Set([
    ...Object.values(TOP_CATEGORIES),
    ...Object.values(SUB_CATEGORIES),
    FALLBACK_CATEGORY,
  ]);
  const missing = [...needed].filter((slug) => !categoryIds.has(slug));
  if (missing.length > 0) {
    if (!dry) throw new Error(`Missing categories: ${missing.join(", ")}`);
    console.warn(`Missing categories (run the migration first): ${missing.join(", ")}`);
  }

  const previouslyPublished = dry
    ? { count: 0 }
    : await supabase
        .from("products")
        .select("id", { count: "exact", head: true })
        .eq("source", SOURCE)
        .eq("status", "published");
  if (previouslyPublished.error) throw previouslyPublished.error;

  const dryCategories = {};
  const countBy = (slug) => (dryCategories[slug] = (dryCategories[slug] ?? 0) + 1);
  const totals = { seen: 0, skipped: 0, created: 0, updated: 0, failed: 0 };
  let batch = [];
  const flush = async () => {
    if (batch.length === 0) return;
    if (!dry) {
      const { data, error } = await supabase.rpc("import_listings", {
        p_source: SOURCE,
        p_items: batch,
      });
      if (error) throw new Error(`import_listings failed: ${error.message}`);
      totals.created += data[0].created;
      totals.updated += data[0].updated;
      totals.failed += data[0].failed;
    }
    batch = [];
  };

  for await (const raw of fetchListings()) {
    totals.seen += 1;
    const listing = toListing(raw, categoryIds);
    if (!listing) {
      totals.skipped += 1;
      continue;
    }
    if (dry && totals.seen <= 2) console.log(JSON.stringify(listing, null, 2));
    if (dry) countBy(categorySlug(raw));
    batch.push(listing);
    if (batch.length >= 100) await flush();
  }
  await flush();

  let hidden = 0;
  const imported = totals.seen - totals.skipped - totals.failed;
  if (!dry) {
    if (imported >= previouslyPublished.count * MIN_SEEN_SHARE) {
      // Some slack for a difference between this machine's clock and the database's.
      const seenBefore = new Date(startedAt.getTime() - 10 * 60_000).toISOString();
      const { data, error } = await supabase.rpc("hide_missing_imports", {
        p_source: SOURCE,
        p_seen_before: seenBefore,
      });
      if (error) throw new Error(`hide_missing_imports failed: ${error.message}`);
      hidden = data;
    } else {
      console.warn(
        `Saw only ${imported} of ${previouslyPublished.count} published listings; ` +
          "not hiding missing ones this time.",
      );
    }
  }

  if (dry) console.log("by category:", dryCategories);
  console.log(
    `${dry ? "[dry run] " : ""}seen=${totals.seen} created=${totals.created} ` +
      `updated=${totals.updated} skipped=${totals.skipped} failed=${totals.failed} hidden=${hidden}`,
  );
  // A few listings can break a rule (e.g. reusing another listing's photo); those are skipped
  // and listed in the database log. Many failures mean something is wrong with the run.
  if (totals.failed > Math.max(10, totals.seen * 0.02)) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.message ?? error);
  process.exit(1);
});
