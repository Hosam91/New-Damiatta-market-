"use client";

import { useActionState } from "react";
import { t } from "@/i18n";
import { login, type LoginState } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <form action={action} className="card w-full max-w-sm space-y-4 p-6">
      <h1 className="text-primary text-xl font-extrabold">{t.admin.login}</h1>
      <label className="block">
        <span className="label">{t.admin.email}</span>
        <input
          className="field"
          type="email"
          name="email"
          dir="ltr"
          required
          autoComplete="username"
        />
      </label>
      <label className="block">
        <span className="label">{t.admin.password}</span>
        <input
          className="field"
          type="password"
          name="password"
          dir="ltr"
          required
          autoComplete="current-password"
        />
      </label>
      {state.error && (
        <p role="alert" className="text-danger text-sm">
          {state.error}
        </p>
      )}
      <button className="btn-primary w-full" disabled={pending}>
        {pending ? t.common.loading : t.admin.login}
      </button>
    </form>
  );
}
