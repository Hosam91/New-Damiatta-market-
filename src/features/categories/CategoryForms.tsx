"use client";

import { useActionState } from "react";
import { t } from "@/i18n";
import type { ActionState } from "@/lib/action-state";
import { deleteCategory, saveCategory } from "./actions";

type Category = { id: string; name: string; slug: string; description: string | null };

export function CategoryForm({ category }: { category?: Category }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveCategory, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      {category && <input type="hidden" name="id" value={category.id} />}
      <label>
        <span className="label">{t.admin.categoryName}</span>
        <input
          className="field"
          name="name"
          defaultValue={category?.name}
          required
          maxLength={60}
        />
      </label>
      <label>
        <span className="label">{t.admin.categorySlug}</span>
        <input
          className="field"
          name="slug"
          dir="ltr"
          defaultValue={category?.slug}
          required
          maxLength={60}
        />
      </label>
      <label className="sm:col-span-2">
        <span className="label">{t.admin.categoryDescription}</span>
        <input
          className="field"
          name="description"
          defaultValue={category?.description ?? ""}
          maxLength={300}
        />
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn-primary" disabled={pending}>
          {category ? t.common.save : t.common.add}
        </button>
        {state.error && (
          <span role="alert" className="text-danger text-sm">
            {state.error}
          </span>
        )}
        {state.ok && <span className="text-success text-sm">{t.common.saved}</span>}
      </div>
    </form>
  );
}

export function DeleteCategoryForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(deleteCategory, {});
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(t.admin.confirmDeleteCategory)) event.preventDefault();
      }}
      className="space-y-2"
    >
      <input type="hidden" name="id" value={id} />
      <button className="btn-danger" disabled={pending}>
        {t.common.delete}
      </button>
      {state.error && (
        <p role="alert" className="text-danger text-sm">
          {state.error}
        </p>
      )}
    </form>
  );
}
