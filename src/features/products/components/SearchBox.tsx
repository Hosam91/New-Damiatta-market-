"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { t } from "@/i18n";

/** Debounced search. The query lives in the URL; a new search returns to page 1. */
export function SearchBox() {
  const router = useRouter();
  const [value, setValue] = useState(useSearchParams().get("q") ?? "");
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  // Triggered by typing only, so paging and category links are never overridden.
  function search(text: string) {
    setValue(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const next = new URLSearchParams(window.location.search);
      if (text.trim()) next.set("q", text.trim());
      else next.delete("q");
      next.delete("page");
      startTransition(() => router.replace(`/?${next}`, { scroll: false }));
    }, 400);
  }

  return (
    <form role="search" action="/" onSubmit={(event) => event.preventDefault()}>
      <input
        type="search"
        name="q"
        className="field"
        value={value}
        maxLength={80}
        placeholder={t.product.searchPlaceholder}
        aria-label={t.product.searchPlaceholder}
        onChange={(event) => search(event.target.value)}
      />
      <p role="status" className="text-muted h-5 text-xs">
        {pending ? t.common.loading : ""}
      </p>
    </form>
  );
}
