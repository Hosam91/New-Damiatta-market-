import { notFound } from "next/navigation";
import { requireAdmin } from "@/features/auth/guard";
import { listCategories } from "@/features/categories/queries";
import { ImportedVisibilityForm } from "@/features/products/components/ImportedVisibilityForm";
import { ProductForm } from "@/features/products/components/ProductForm";
import { getAdminProduct } from "@/features/products/queries";
import { t } from "@/i18n";

export default async function EditProductPage({ params }: PageProps<"/admin/products/[id]/edit">) {
  const supabase = await requireAdmin();
  const [product, categories] = await Promise.all([
    getAdminProduct(supabase, (await params).id),
    listCategories(supabase),
  ]);
  if (!product) notFound();

  return (
    <>
      <h1 className="mb-4 text-xl font-extrabold">{t.admin.editProduct}</h1>
      {product.source_url ? (
        <div className="card space-y-4 p-4">
          <p className="font-bold">{product.title}</p>
          <p className="text-muted">{t.admin.importedEditNote}</p>
          <div className="flex flex-wrap gap-2">
            <a
              href={product.source_url}
              className="btn-outline"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t.admin.viewSource}
            </a>
            <ImportedVisibilityForm id={product.id} published={product.status === "published"} />
          </div>
        </div>
      ) : (
        <ProductForm categories={categories} product={product} />
      )}
    </>
  );
}
