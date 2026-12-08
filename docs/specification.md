# Project Specification: Used Products Marketplace, New Damietta, Egypt

## 1. Overview

Build a local website that displays used products for sale in New Damietta. Visitors browse, search and contact sellers directly. It is free for visitors.

It is display-only: no payments, checkout or transactions. Only the admin can add and publish listings; users cannot publish anything themselves. Sellers send their items to the admin on WhatsApp, using the button on the website, and agree to have their contact number shown.

Most visitors will use phones on mobile data, so design mobile-first.

## 2. Technology Stack

- Next.js (current stable version, App Router, `proxy.ts` rather than `middleware.ts`)
- TypeScript (strict)
- Tailwind CSS
- Supabase: PostgreSQL, Auth, Storage
- `@supabase/ssr` with publishable keys; verify users on the server with `getClaims()`
- `browser-image-compression`

## 3. Language and Localization

- Arabic is the default language, with RTL layout from the first commit.
- Keep all UI text in translation files so another language can be added later. Version 1 ships in Arabic only.
- Use logical CSS properties (start/end, not left/right).
- Prices in Egyptian pounds (EGP).
- Validate Egyptian phone numbers, accept Arabic and Western digits, and store them in international format (+20) so WhatsApp links work.
- Code, comments and database names stay in English.

## 4. Version 1 Scope

**Public visitors (no account)**

- Browse published products, 24 per page.
- Search by product name.
- Filter by category.
- View a product page with an image gallery.
- Contact the seller by WhatsApp or phone call.
- Contact the admin on WhatsApp to list an item.
- Share a product to Facebook or WhatsApp.

**Admin (login required)**

- Create, view, edit and delete products and categories.
- Upload and remove product images and choose the main image.
- Set status: draft, published or sold.
- Change the admin WhatsApp number shown on the website.

**Later, not in version 1**

- Price range and other filters.
- Drag-and-drop image reordering.

**Out of scope**

- Cart, checkout, payments, orders.
- Buyer or seller accounts, seller dashboards, messaging.

## 5. Public Website

**Listing page**

- Cards show the thumbnail, title, price, category, condition and area.
- Newest first.
- Search is debounced; search, category and page number are kept in the URL.
- Changing the search or category returns to page 1.

**Arabic search**

- Treat أ / إ / آ / ا, ى / ي and ة / ه as equivalent and ignore diacritics.
- Normalize both the stored title and the query, and index with `pg_trgm`.

**Product page (`/products/[id]`)**

- Title, description, price (with a "negotiable" label if set), category, condition, area, gallery and seller contact.
- WhatsApp button with a pre-filled message naming the product, and a click-to-call link.
- Open Graph title, image and price, so links preview well on WhatsApp and Facebook.

**Share buttons**

- Facebook and WhatsApp share buttons on every product page, near the title or gallery.
- They share the full public URL of the product; the WhatsApp message includes the title and price.
- Use plain share links, with no third-party SDKs or tracking scripts.

**Admin WhatsApp button ("أعلن عن منتجك")**

- Always visible on every public page: a floating button in a bottom corner, on mobile and desktop.
- Opens WhatsApp with the admin number and a pre-filled Arabic message asking to list a product.
- Must not cover content or other buttons.
- Must look clearly different from the "contact seller" button, so visitors do not confuse the two.
- The number comes from the database. A change in the dashboard appears on the site without redeploying. Hide the button if no number is set.

**Status visibility**

| Status    | In listings | Product page                                |
| --------- | ----------- | ------------------------------------------- |
| draft     | No          | Not found                                   |
| published | Yes         | Visible                                     |
| sold      | No          | Visible with a "sold" label, contact hidden |

## 6. Admin Dashboard

- Login with Supabase Auth. No public registration; admin accounts are created manually.
- Product list with search, status and category filters, and pagination.
- Product form with image previews, validation, and "save draft" or "publish".
- Confirm before any deletion.
- A category that still has products cannot be deleted; tell the admin to move the products first.

**Safe product deletion:** set the product to draft, remove its files from Storage, then delete the database rows. If a step fails, show the error and let the admin retry without breaking anything.

**Failed uploads:** if saving image metadata fails, remove the uploaded files so none are left orphaned.

**Settings page:** edit the admin WhatsApp number, with Egyptian number validation and a "test link" button.

## 7. Design

- Clean, simple and elegant, with a royal feel.
- Suggested palette: deep royal blue or navy, a restrained gold accent, and warm off-white backgrounds.
- A clear Arabic font such as Cairo or Tajawal.
- Generous spacing, consistent cards, subtle shadows and few animations. Gold is for accents, not large areas or small text.
- Readable contrast and comfortable tap targets on phones.
- Define colors, fonts and spacing once as design tokens.
- **All colors live in one file** (for example `src/styles/theme.css`) as CSS variables mapped into the Tailwind theme.
- Name them by role, not by shade: `primary`, `accent`, `background`, `surface`, `text`, `muted`, `border`, `success`, `danger`. Include a matching text color for filled buttons, such as `on-primary`.
- Components use only these names. No hex values, `rgb()` or default Tailwind colors (like `blue-600`) anywhere else.
- Changing the whole color scheme must require editing only that file. The one exception is brand colors that must not change, such as WhatsApp green and Facebook blue, which are also defined there.

## 8. Images

- Maximum 6 images per product.
- Compress and resize in the browser before upload:
  - Full image: WebP, longest side 1600px, about 300 KB.
  - Thumbnail: WebP, longest side 400px, about 40 KB.
- Provide a fallback if the browser cannot produce WebP, and a clear error for unsupported formats such as HEIC.
- Public bucket with random filenames. Draft images are unlisted, not private; this is accepted for version 1.
- Enforce allowed file types and maximum size on the bucket, not only in the browser.
- Lazy-load images below the fold. Serve the prepared files directly rather than relying on paid or quota-limited image optimization.

## 9. Database

Provide the schema as SQL migration files in the repository.

**categories:** `id`, `name`, `slug` (unique), `description` (optional), `created_at`, `updated_at`

**products:** `id`, `title`, `title_normalized`, `description`, `price` (nullable), `is_negotiable`, `condition` (like_new, good, fair), `area`, `category_id`, `status` (draft, published, sold), `contact_name` (optional), `contact_phone`, `contact_whatsapp` (optional), `created_at`, `updated_at`, `published_at`

**product_images:** `id`, `product_id`, `storage_path`, `thumbnail_path`, `display_order` (the first is the main image), `created_at`

**admins:** `user_id` (references `auth.users`)

**site_settings:** a single row with `id`, `admin_whatsapp`, `updated_at`

**Quality rules**

- Consistent snake_case naming and a normalized schema.
- Constraints in the database, not only in the app.
- Generate TypeScript types from the schema.
- Every schema change is a new migration; never edit an applied one.

Add foreign keys, check constraints and indexes for search, category, status and sorting.

## 10. Security

- Enable Row Level Security on every table.
- "Admin" means the user is listed in `admins`. Being logged in is not enough.
- Public can read categories, and products and image records only when the product is published or sold.
- Only admins can write to tables and Storage.
- Public can read `site_settings`; only admins can update it. Never store secrets in it.
- Nobody can add themselves to `admins` through the API.
- Check authorization in every server action, not only in route protection.
- Validate all input on the server.
- Never expose secret keys in frontend code or commit them.

## 11. Cost and Operations

- Stay within free tiers. In Phase 1, list the current limits of every service used and what happens when each is exceeded.
- Account for Supabase free project pausing and the lack of automatic backups; propose a simple backup method.
- Choose free hosting whose terms allow the intended use, and explain the choice in the README.
- Do not add any paid service without discussing the cost first.

## 12. Code Quality

- Feature-oriented structure (`app/`, `features/`, `components/`, `lib/supabase/`).
- Keep UI separate from data access and business logic.
- No unnecessary `any`, abstractions or global state libraries.
- Handle loading, empty, success and error states.
- Small, focused, reusable components with clear names.
- All database queries live in feature services, not inside UI components.
- Validation schemas are shared between client and server.
- ESLint and Prettier pass before a phase is considered done.
- Paginate every list query and select only the columns needed, so the site stays fast as data grows.
- A README explains setup, environment variables and the folder structure.

## 13. Implementation Phases

1. **Plan:** review this specification and write down the architecture, schema, security policies and any assumptions.
2. **Setup:** Next.js, Tailwind, design tokens, Arabic RTL base layout, translation files, environment variables (including the public site URL).
3. **Supabase:** migrations, RLS policies, Storage bucket, first admin. Test as anonymous, non-admin user and admin.
4. **Admin access:** login, protected routes, dashboard layout.
5. **Categories and settings:** category management and the admin WhatsApp number.
6. **Products and images:** full management, uploads, publishing and safe deletion.
7. **Public website:** listing, search, filter, pagination, product page, contact actions, share buttons and the floating admin WhatsApp button.
8. **Testing and optimization:** permissions, search, uploads, deletion, mobile and desktop layouts, performance.
9. **Deployment:** production setup and a security check on the live site.

## 14. Execution

Complete all phases without waiting for approval between them. Test each phase before moving on. Record important decisions in the README. Stop only for something that needs my account, a password or secret, a payment, or an action that cannot be undone. At the end, report what was built, what was tested and what is left.
