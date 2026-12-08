"use client";

import { useActionState, useState } from "react";
import { t } from "@/i18n";
import type { ActionState } from "@/lib/action-state";
import { whatsappLink } from "@/lib/links";
import { normalizeMobile } from "@/lib/phone";
import { saveSettings } from "./actions";

export function SettingsForm({ initialNumber }: { initialNumber: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveSettings, {});
  const [value, setValue] = useState(initialNumber);
  const number = normalizeMobile(value);

  return (
    <form action={action} className="card max-w-lg space-y-4 p-5">
      <label className="block">
        <span className="label">{t.admin.whatsappNumber}</span>
        <input
          className="field"
          name="whatsapp"
          type="tel"
          dir="ltr"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="01xxxxxxxxx"
        />
        <span className="text-muted mt-1 block text-sm">{t.admin.whatsappHint}</span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-primary" disabled={pending}>
          {t.common.save}
        </button>
        {number && (
          <a
            className="btn-outline"
            href={whatsappLink(number, t.site.advertiseMessage)}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t.admin.testLink}
          </a>
        )}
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
