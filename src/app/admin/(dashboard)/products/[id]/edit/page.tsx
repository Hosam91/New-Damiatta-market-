import { notFound } from "next/navigation";
import { requireAdmin } from "@/features/auth/guard";
import { listCategories } from "@/features/categories/queries";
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
      <ProductForm categories={categories} product={product} />
    </>
  );
}
