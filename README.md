# سوق دمياط الجديدة — New Damietta used-products marketplace

Arabic (RTL), display-only listings. Only admins publish; visitors browse, share and contact
sellers on WhatsApp or by phone. Full requirements: [docs/specification.md](docs/specification.md).

**Stack:** Next.js 16 (App Router), TypeScript, Tailwind CSS 4, Supabase (Postgres, Auth, Storage).

## Run it locally

```bash
npm install
cp .env.example .env.local
npm run dev            # http://localhost:3000, dashboard at /admin
```

| Variable                               | Meaning                                               |
| -------------------------------------- | ----------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Supabase project URL                                  |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key (safe in the browser)                 |
| `NEXT_PUBLIC_SITE_URL`                 | Public site address, used by share links and previews |

No secret key is used anywhere in this project.

Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run format:check`, `npm run build`.

## One-time setup in the Supabase dashboard

1. **Authentication → Sign In / Providers:** turn off "Allow new users to sign up".
2. **Authentication → Users → Add user:** your email and password, with "Auto confirm user".
3. **SQL Editor:** make that user an admin:

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'you@example.com';
```

4. Sign in at `/admin`, then set the WhatsApp number under الإعدادات (Settings).
   The "أعلن عن منتجك" button stays hidden until a number is saved.

## Structure

```text
src/app/(public)     listing and product pages
src/app/admin        login and dashboard
src/features/*       queries, server actions, validation and components per feature
src/lib              Supabase clients, Arabic search, phone numbers, links
src/i18n/ar.ts       all UI text
src/styles/theme.css the only place colors are defined
src/proxy.ts         admin session refresh and redirect
supabase/migrations  database schema, security policies, bucket, starter categories
```

## Decisions worth knowing

- **Authorization** is enforced by Row Level Security. "Admin" means a row in `admins`; server
  actions check it again.
- **Seller numbers** live in `product_contacts`, readable by the public only while the product is
  published, so sold items do not expose them through the API either.
- **Public pages** use an anonymous client, so drafts never appear there, even for a signed-in admin.
- **Images** are resized in the browser (about 300 KB full, 40 KB thumbnail), served directly from
  Storage with a one-year cache. The bucket is public with random names: draft images are unlisted,
  not private.
- **Arabic search** normalizes أ/إ/آ/ا, ى/ي, ة/ه and diacritics in both the database
  (`normalize_arabic`) and the app (`src/lib/arabic.ts`). Change them together.
- **Schema changes** are new migration files. Never edit an applied one; update
  `src/types/database.ts` afterwards.

## Free-tier limits and backups

Checked in December 2026; confirm on the providers' pricing pages.

- Supabase Free: 500 MB database, 1 GB storage, 5 GB egress plus 5 GB cached, 2 active projects.
  Projects **pause after a week of inactivity** (restore from the dashboard) and have **no automatic
  backups**. With six photos per item, 1 GB holds roughly 500 products; with three, about 1,000.
- Delete sold items you no longer need, to free storage.
- **Backup:** Settings → "تنزيل نسخة احتياطية" downloads all table data as JSON. Do it weekly.
  Image files are not included, and there is no automated restore.

## Hosting

- **Non-commercial:** Vercel Hobby. Import the GitHub repo and add the three variables above.
- **If the site earns money** (ads, fees, commission): Vercel Hobby does not allow it. Use a paid
  Vercel plan, or a host whose free plan permits commercial use.
