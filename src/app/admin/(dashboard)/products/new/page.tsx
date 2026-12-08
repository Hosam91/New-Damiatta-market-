import { requireAdmin } from "@/features/auth/guard";
import { listCategories } from "@/features/categories/queries";
import { ProductForm } from "@/features/products/components/ProductForm";
import { t } from "@/i18n";

export default async function NewProductPage() {
  const categories = await listCategories(await requireAdmin());
  return (
    <>
      <h1 className="mb-4 text-xl font-extrabold">{t.admin.newProduct}</h1>
      <ProductForm categories={categories} />
    </>
  );
}
