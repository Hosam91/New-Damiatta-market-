"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/features/auth/guard";
import { t } from "@/i18n";
import type { ActionState } from "@/lib/action-state";
import { normalizeMobile } from "@/lib/phone";

export async function saveSettings(_: ActionState, form: FormData): Promise<ActionState> {
  const supabase = await requireAdmin();
  const input = String(form.get("whatsapp") ?? "").trim();
  const number = input ? normalizeMobile(input) : null;
  if (input && !number) return { error: t.errors.mobile };

  const { error } = await supabase
    .from("site_settings")
    .update({ admin_whatsapp: number })
    .eq("id", 1);
  if (error) return { error: t.common.genericError };

  revalidatePath("/", "layout");
  return { ok: true };
}
