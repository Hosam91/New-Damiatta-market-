"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/features/auth/guard";
import { t, type ErrorKey } from "@/i18n";
import type { ActionState } from "@/lib/action-state";
import { categorySchema } from "./schema";

export async function saveCategory(_: ActionState, form: FormData): Promise<ActionState> {
  const supabase = await requireAdmin();
  const id = z.uuid().safeParse(form.get("id"));
  const parsed = categorySchema.safeParse({
    name: form.get("name"),
    slug: form.get("slug"),
    description: form.get("description") ?? "",
  });
  if (!parsed.success) return { error: t.errors[parsed.error.issues[0].message as ErrorKey] };

  const { error } = id.success
    ? await supabase.from("categories").update(parsed.data).eq("id", id.data)
    : await supabase.from("categories").insert(parsed.data);

  if (error) return { error: error.code === "23505" ? t.admin.duplicate : t.common.genericError };
  revalidatePath("/admin/categories");
  return { ok: true };
}

export async function deleteCategory(_: ActionState, form: FormData): Promise<ActionState> {
  const supabase = await requireAdmin();
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) return { error: t.common.genericError };

  const { error } = await supabase.from("categories").delete().eq("id", id.data);
  // 23503: the foreign key from products blocks deleting a category that is in use.
  if (error)
    return { error: error.code === "23503" ? t.admin.categoryInUse : t.common.genericError };
  revalidatePath("/admin/categories");
  return { ok: true };
}
