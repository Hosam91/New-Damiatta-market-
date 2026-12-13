"use client";

import { useActionState } from "react";
import { t } from "@/i18n";
import type { ActionState } from "@/lib/action-state";
import { setImportedVisibility } from "../actions";

export function ImportedVisibilityForm({ id, published }: { id: string; published: boolean }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(setImportedVisibility, {});
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="visible" value={String(!published)} />
      <button className="btn-outline" disabled={pending}>
        {pending ? t.common.loading : published ? t.admin.hide : t.admin.show}
      </button>
      {state.error && (
        <p role="alert" className="text-danger mt-1 text-sm">
          {state.error}
        </p>
      )}
    </form>
  );
}
