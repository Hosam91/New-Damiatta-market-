"use client";

import { t } from "@/i18n";

export function ErrorState({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="card mx-auto max-w-md space-y-4 p-8 text-center">
      <p>{t.common.genericError}</p>
      <button type="button" className="btn-primary" onClick={reset}>
        {t.common.retry}
      </button>
    </div>
  );
}
