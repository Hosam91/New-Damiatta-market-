"use client";

import { useActionState, useState } from "react";
import { t } from "@/i18n";
import type { ActionState } from "@/lib/action-state";
import { approveSubmission, rejectSubmission } from "../actions";

export function ApproveForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(approveSubmission, {});
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(t.admin.confirmApprove)) event.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button className="btn-primary" disabled={pending}>
        {pending ? t.common.loading : t.admin.approve}
      </button>
      {state.error && (
        <p role="alert" className="text-danger mt-1 text-sm">
          {state.error}
        </p>
      )}
    </form>
  );
}

export function RejectForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(rejectSubmission, {});
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button type="button" className="btn-outline" onClick={() => setOpen(true)}>
        {t.admin.reject}
      </button>
    );
  }

  return (
    <form
      action={action}
      className="flex flex-wrap items-center gap-2"
      onSubmit={(event) => {
        if (!window.confirm(t.admin.confirmReject)) event.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <input className="field" name="reason" placeholder={t.admin.rejectReason} maxLength={300} />
      <button className="btn-danger" disabled={pending}>
        {pending ? t.common.loading : t.admin.reject}
      </button>
      {state.error && (
        <p role="alert" className="text-danger text-sm">
          {state.error}
        </p>
      )}
    </form>
  );
}
