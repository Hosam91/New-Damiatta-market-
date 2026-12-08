import { requireAdmin } from "@/features/auth/guard";
import { CategoryForm, DeleteCategoryForm } from "@/features/categories/CategoryForms";
import { listCategoriesWithCounts } from "@/features/categories/queries";
import { t } from "@/i18n";

export default async function CategoriesPage() {
  const categories = await listCategoriesWithCounts(await requireAdmin());
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">{t.admin.categories}</h1>
      <section className="card p-4">
        <h2 className="mb-3 font-bold">{t.admin.newCategory}</h2>
        <CategoryForm key={categories.length} />
      </section>
      <ul className="space-y-3">
        {categories.map((category) => (
          <li key={category.id} className="card p-4">
            <details>
              <summary className="cursor-pointer py-1 font-bold">
                {category.name}{" "}
                <span className="text-muted text-sm font-normal">
                  ({category.productCount} {t.admin.productsCount})
                </span>
              </summary>
              <div className="mt-3 space-y-3">
                <CategoryForm category={category} />
                <DeleteCategoryForm id={category.id} />
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
