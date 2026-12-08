"use client";

import { useActionState } from "react";
import { t } from "@/i18n";
import type { ActionState } from "@/lib/action-state";
import { deleteProduct } from "../actions";

export function DeleteProductForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(deleteProduct, {});
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(t.admin.confirmDeleteProduct)) event.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button className="btn-danger" disabled={pending}>
        {pending ? t.common.loading : t.common.delete}
      </button>
      {state.error && (
        <p role="alert" className="text-danger mt-1 text-sm">
          {state.error}
        </p>
      )}
    </form>
  );
}
