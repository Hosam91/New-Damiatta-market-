"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

type Option = { value: string; label: string };

/**
 * A filter dropdown that updates its URL parameter, keeping the search and the other filter
 * and returning to page 1. Inside a GET form, so it also works without JavaScript.
 */
export function FilterSelect({
  name,
  label,
  allLabel,
  options,
  value,
}: {
  name: string;
  label: string;
  allLabel: string;
  options: Option[];
  value: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function change(next: string) {
    const params = new URLSearchParams(window.location.search);
    if (next) params.set(name, next);
    else params.delete(name);
    params.delete("page");
    const query = params.toString();
    startTransition(() => router.push(query ? `/?${query}` : "/", { scroll: false }));
  }

  return (
    <label className="min-w-0 flex-1">
      <span className="label">{label}</span>
      <select
        name={name}
        className="field"
        value={value}
        disabled={pending}
        onChange={(event) => change(event.target.value)}
      >
        <option value="">{allLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
