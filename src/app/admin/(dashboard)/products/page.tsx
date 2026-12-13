import Link from "next/link";
import { Pagination } from "@/components/ui/Pagination";
import { requireAdmin } from "@/features/auth/guard";
import { listCategories } from "@/features/categories/queries";
import { DeleteProductForm } from "@/features/products/components/DeleteProductForm";
import { ADMIN_PAGE_SIZE, listAdminProducts } from "@/features/products/queries";
import { t } from "@/i18n";
import { formatPrice } from "@/lib/format";
import { firstParam, parsePage } from "@/lib/pagination";
import { imageUrl } from "@/lib/storage";
import { ImportedVisibilityForm } from "@/features/products/components/ImportedVisibilityForm";
import { isUuid } from "@/lib/uuid";
import type { ProductStatus } from "@/types/database";

export default async function AdminProductsPage({ searchParams }: PageProps<"/admin/products">) {
  const supabase = await requireAdmin();
  const query = await searchParams;
  const search = (firstParam(query.q) ?? "").slice(0, 80);
  const categoryParam = firstParam(query.category) ?? "";
  const categoryId = isUuid(categoryParam) ? categoryParam : null;
  const statusParam = firstParam(query.status) ?? "";
  const status = statusParam in t.product.statuses ? (statusParam as ProductStatus) : null;
  const page = parsePage(firstParam(query.page));

  const [categories, { products, total }] = await Promise.all([
    listCategories(supabase),
    listAdminProducts(supabase, { search, categoryId, status, page }),
  ]);

  const params: Record<string, string> = {};
  if (search) params.q = search;
  if (categoryId) params.category = categoryId;
  if (status) params.status = status;

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold">{t.admin.products}</h1>
        <Link href="/admin/products/new" className="btn-primary">
          {t.admin.newProduct}
        </Link>
      </div>

      <form className="card mb-4 grid gap-3 p-4 sm:grid-cols-4">
        <input
          type="search"
          name="q"
          className="field"
          defaultValue={search}
          placeholder={t.product.searchPlaceholder}
          aria-label={t.product.searchPlaceholder}
        />
        <select
          name="status"
          className="field"
          defaultValue={status ?? ""}
          aria-label={t.admin.status}
        >
          <option value="">
            {t.admin.status}: {t.common.all}
          </option>
          {Object.entries(t.product.statuses).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          name="category"
          className="field"
          defaultValue={categoryId ?? ""}
          aria-label={t.product.category}
        >
          <option value="">
            {t.product.category}: {t.common.all}
          </option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        <button className="btn-outline">{t.common.search}</button>
      </form>

      {products.length === 0 ? (
        <p className="card text-muted p-10 text-center">{t.admin.noProducts}</p>
      ) : (
        <ul className="space-y-3">
          {products.map((product) => (
            <li key={product.id} className="card flex flex-wrap items-center gap-4 p-3">
              <div className="bg-accent-soft size-16 overflow-hidden rounded-xl">
                {product.product_images[0] && (
                  <img
                    src={imageUrl(product.product_images[0].thumbnail_path)}
                    alt=""
                    loading="lazy"
                    className="size-full object-cover"
                  />
                )}
              </div>
              <div className="min-w-40 flex-1">
                <p className="font-bold">{product.title}</p>
                <p className="text-muted text-sm">
                  {formatPrice(product.price)} · {product.categories?.name}
                </p>
                <span
                  className={
                    product.status === "published" ? "badge bg-success-soft text-success" : "badge"
                  }
                >
                  {t.product.statuses[product.status]}
                </span>
                {product.source && <span className="badge ms-2">{t.admin.imported}</span>}
              </div>
              {product.source_url ? (
                <>
                  <a
                    href={product.source_url}
                    className="btn-outline"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t.admin.viewSource}
                  </a>
                  <ImportedVisibilityForm
                    id={product.id}
                    published={product.status === "published"}
                  />
                </>
              ) : (
                <>
                  <Link href={`/admin/products/${product.id}/edit`} className="btn-outline">
                    {t.common.edit}
                  </Link>
                  <DeleteProductForm id={product.id} />
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <Pagination
        page={page}
        total={total}
        pageSize={ADMIN_PAGE_SIZE}
        basePath="/admin/products"
        params={params}
      />
    </>
  );
}
