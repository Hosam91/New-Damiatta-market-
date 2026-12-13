"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/features/auth/guard";
import { t, type ErrorKey } from "@/i18n";
import type { ActionState } from "@/lib/action-state";
import { IMAGE_BUCKET, isExternalImage } from "@/lib/storage";
import { productSchema, type ProductInput } from "./schema";

function refresh() {
  revalidatePath("/admin/products");
  revalidatePath("/", "layout");
}

export async function saveProduct(
  id: string | null,
  input: ProductInput,
): Promise<{ id: string } | { error: string }> {
  const supabase = await requireAdmin();
  const productId = z.uuid().nullable().safeParse(id);
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return { error: t.errors[parsed.error.issues[0].message as ErrorKey] };
  if (!productId.success) return { error: t.common.genericError };

  const value = parsed.data;
  const { data, error } = await supabase.rpc("save_product", {
    p_id: productId.data,
    p_title: value.title,
    p_description: value.description,
    p_price: value.price,
    p_is_negotiable: value.isNegotiable,
    p_condition: value.condition,
    p_area: value.area,
    p_city: value.city,
    p_category_id: value.categoryId,
    p_status: value.status,
    p_contact_name: value.contactName,
    p_contact_phone: value.contactPhone,
    p_contact_whatsapp: value.contactWhatsapp,
  });
  if (error) return { error: t.common.genericError };
  refresh();
  return { id: data };
}

/** Records an uploaded image. The files are removed again if the row cannot be saved. */
export async function addProductImage(
  productId: string,
  imageId: string,
  extension: "webp" | "jpg",
  displayOrder: number,
): Promise<ActionState> {
  const supabase = await requireAdmin();
  const parsed = z
    .object({
      productId: z.uuid(),
      imageId: z.uuid(),
      extension: z.enum(["webp", "jpg"]),
      displayOrder: z.number().int().min(0).max(1000),
    })
    .safeParse({ productId, imageId, extension, displayOrder });
  if (!parsed.success) return { error: t.common.genericError };

  // Paths are rebuilt on the server so a client can never point a row at another file.
  const base = `${parsed.data.productId}/${parsed.data.imageId}`;
  const storagePath = `${base}.${parsed.data.extension}`;
  const thumbnailPath = `${base}-thumb.${parsed.data.extension}`;

  const { error } = await supabase.from("product_images").insert({
    id: parsed.data.imageId,
    product_id: parsed.data.productId,
    storage_path: storagePath,
    thumbnail_path: thumbnailPath,
    display_order: parsed.data.displayOrder,
  });
  if (error) {
    await supabase.storage.from(IMAGE_BUCKET).remove([storagePath, thumbnailPath]);
    return {
      error: error.message.includes("image_limit_reached")
        ? t.errors.imageLimit
        : t.common.genericError,
    };
  }
  refresh();
  return { ok: true };
}

export async function setMainImage(imageId: string): Promise<ActionState> {
  const supabase = await requireAdmin();
  if (!z.uuid().safeParse(imageId).success) return { error: t.common.genericError };
  const { error } = await supabase.rpc("set_main_image", { p_image_id: imageId });
  if (error) return { error: t.common.genericError };
  refresh();
  return { ok: true };
}

/** Files first, then the row: if either step fails, running it again is safe. */
export async function deleteProductImage(imageId: string): Promise<ActionState> {
  const supabase = await requireAdmin();
  if (!z.uuid().safeParse(imageId).success) return { error: t.common.genericError };

  const { data: image, error } = await supabase
    .from("product_images")
    .select("storage_path, thumbnail_path")
    .eq("id", imageId)
    .maybeSingle();
  if (error) return { error: t.common.genericError };
  if (!image) return { ok: true };

  const files = [image.storage_path, image.thumbnail_path].filter((path) => !isExternalImage(path));
  if (files.length > 0) {
    const removed = await supabase.storage.from(IMAGE_BUCKET).remove(files);
    if (removed.error) return { error: t.common.genericError };
  }

  const deleted = await supabase.from("product_images").delete().eq("id", imageId);
  if (deleted.error) return { error: t.common.genericError };
  refresh();
  return { ok: true };
}

/** Hide, remove every file in the product's folder, then delete the rows. */
export async function deleteProduct(_: ActionState, form: FormData): Promise<ActionState> {
  const supabase = await requireAdmin();
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) return { error: t.common.genericError };

  const hidden = await supabase.from("products").update({ status: "draft" }).eq("id", id.data);
  if (hidden.error) return { error: t.common.genericError };

  // Listing the folder also catches files left behind by interrupted uploads.
  const bucket = supabase.storage.from(IMAGE_BUCKET);
  const listed = await bucket.list(id.data, { limit: 100 });
  if (listed.error) return { error: t.common.genericError };
  if (listed.data.length > 0) {
    const removed = await bucket.remove(listed.data.map((file) => `${id.data}/${file.name}`));
    if (removed.error) return { error: t.common.genericError };
  }

  const { error } = await supabase.from("products").delete().eq("id", id.data);
  if (error) return { error: t.common.genericError };
  refresh();
  redirect("/admin/products");
}

/**
 * Imported listings are hidden or shown rather than deleted: a deleted one would come back
 * with the next import, while a hidden one stays hidden (the import never changes the status
 * of a listing it already has).
 */
export async function setImportedVisibility(_: ActionState, form: FormData): Promise<ActionState> {
  const supabase = await requireAdmin();
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) return { error: t.common.genericError };
  const status = form.get("visible") === "true" ? "published" : "draft";

  const { error } = await supabase
    .from("products")
    .update({ status })
    .eq("id", id.data)
    .not("source", "is", null);
  if (error) return { error: t.common.genericError };
  refresh();
  return { ok: true };
}
