# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Arabic-only (RTL) used-products marketplace for Damietta. Listings are display-only: visitors browse
and contact sellers via WhatsApp/phone. Admins publish products; sellers can also submit a listing
through `/sell`, which waits in a queue for admin approval; and `scripts/import-dubizzle.mjs` imports
Dubizzle listings in Damietta Governorate every 6 hours (GitHub Actions). Full requirements:
`docs/specification.md`. Setup, Supabase dashboard steps and hosting notes: `README.md`.

Stack: Next.js 16 (App Router, React 19), TypeScript, Tailwind CSS 4, Supabase (Postgres, Auth,
Storage), Zod 4, Vitest.

## Commands

```bash
npm run dev                              # http://localhost:3000, dashboard at /admin
npm run lint                             # eslint
npm run typecheck                        # next typegen && tsc --noEmit
npm test                                 # vitest run (src/**/*.test.ts)
npx vitest run src/lib/arabic.test.ts    # single test file
npx vitest run -t "name"                 # tests matching a name
npm run format:check                     # prettier (npm run format to fix)
npm run build
npm run import:dubizzle -- --dry         # fetch + map Dubizzle listings, write nothing
```

Env vars go in `.env.local` (copy `.env.example`). Only the Supabase URL and **publishable** key are
used; there is no service/secret key anywhere, so every privileged operation must work through RLS
or `security definer` SQL functions.

## Architecture

- `src/app/(public)` — public pages; `src/app/admin/(dashboard)` — admin pages (incl. a JSON
  `backup/route.ts`). `src/features/<feature>/` holds each feature's `queries.ts` (reads),
  `actions.ts` (`"use server"` mutations), `schema.ts` (Zod, shared by client and server) and
  components. Database access belongs in feature queries/actions, not UI components.
- **Three Supabase clients** in `src/lib/supabase/`:
  - `public.ts` — always anonymous, no session. Public pages use it so drafts never leak even when
    an admin is signed in.
  - `server.ts` — cookie/session-aware, for the admin area.
  - `client.ts` — browser client, used only for direct image uploads to Storage.
- **Authorization** is enforced by RLS (`private.is_admin()` = row in `admins`). Every admin server
  action starts with `requireAdmin()` (`src/features/auth/guard.ts`), which returns the session
  client. `src/proxy.ts` (Next 16's replacement for middleware) only refreshes the session and
  redirects `/admin/*` — it is not a security boundary.
- **Writes go through SQL functions** where multiple tables are involved: `save_product` writes
  `products` + `product_contacts` together; `submit_listing` / `submit_listing_image` let anonymous
  users create pending submissions without any table insert policy. Error codes raised in SQL (e.g.
  `phone_pending_exists`, `image_limit_reached`) are matched by substring in actions and mapped to
  i18n messages.
- **Seller contacts** live in `product_contacts`, readable publicly only while the product is
  published.
- **Images:** resized/compressed in the browser (`image-processing.ts`), uploaded directly to Storage
  as `<productId>/<imageId>.<ext>` plus `-thumb`, then recorded via a server action; on failure the
  uploaded files are removed. `product-images` is a public bucket (random names, 1-year cache);
  `submission-images` is private. Approving a submission (`approveSubmission`) creates the product
  as draft, copies files between buckets, then publishes. Max 6 images (`MAX_IMAGES`, also enforced
  by DB triggers).
- **Server action return shape:** `ActionState` (`{ ok?, error? }`) for `useActionState` forms, or
  `{ id } | { error }` for programmatic calls. Zod error messages are `ErrorKey`s looked up in
  `t.errors`.
- **Imported products** (`products.source` not null, unique on `source, source_id`): no
  `product_contacts` row (the page links to `source_url` instead), and `product_images` holds full
  `https://` URLs in `storage_path`/`thumbnail_path` — always go through `imageUrl()` /
  `isExternalImage()`. They are written only by the `import_listings` / `hide_missing_imports` SQL
  functions; the admin UI can hide/show them but not edit or delete them. The importer never
  changes the status of an existing row, so an admin's hide sticks.
- **Visitor stats:** `VisitTracker` (public layout) beacons each pathname to `/api/visit`, which
  hashes Cairo day + IP + user agent (+ `VISIT_SALT`) and calls `record_visit`. Tables
  `daily_visitors` / `daily_product_views` are admin-read-only; the dashboard reads them through
  `visit_stats` / `top_viewed_products`.
- **Public submission spam guard:** honeypot field + minimum fill time, checked server-side in
  `submitListing`.

## Conventions

- **All UI text** lives in `src/i18n/ar.ts` (accessed as `t`); don't hardcode strings in components.
- **Colors** are defined only in `src/styles/theme.css`; Tailwind's default palette is disabled, so
  only the theme's color names work.
- **Cities** (`products.city`, `submissions.city`) come from a fixed list: the `public.city`
  domain in SQL, `src/lib/cities.ts` in the app and a `CITIES` set in the import script. Change all
  three together. The slugs are Dubizzle's level-2 location slugs. `area` is the free-text district;
  show the two with `placeLabel()`.
- **Arabic search normalization** (أ/إ/آ/ا, ى/ي, ة/ه, diacritics) exists in both SQL
  `normalize_arabic` and `src/lib/arabic.ts` — change them together.
- **Schema changes** are new files in `supabase/migrations/`; never edit an applied migration. Update
  `src/types/database.ts` afterwards to match.
- Paginate list queries and select only needed columns.
- `<img>` is used intentionally (`no-img-element` is off): images are pre-resized and served
  straight from Storage.
