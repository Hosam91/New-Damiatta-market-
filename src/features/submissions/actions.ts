"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/features/auth/guard";
import { t, type ErrorKey } from "@/i18n";
import type { ActionState } from "@/lib/action-state";
import { IMAGE_BUCKET, SUBMISSION_BUCKET } from "@/lib/storage";
import { publicClient } from "@/lib/supabase/public";
import { submissionSchema, type SubmissionInput } from "./schema";

// ---- Public: anyone can propose a listing; it stays pending until an admin acts on it. ----

const MIN_FILL_SECONDS = 3;

/**
 * `guard.renderedAt` is a client-side timestamp taken when the form first rendered; a real
 * person can't fill it in under a few seconds. Both checks are enforced here, not only in the
 * browser, since a server action is a public endpoint a bot can call directly.
 */
export async function submitListing(
  input: SubmissionInput,
  guard: { honeypot: string; renderedAt: number },
): Promise<{ id: string | null } | { error: string }> {
  if (guard.honeypot || Date.now() - guard.renderedAt < MIN_FILL_SECONDS * 1000) {
    return { id: null };
  }

  const parsed = submissionSchema.safeParse(input);
  if (!parsed.success) return { error: t.errors[parsed.error.issues[0].message as ErrorKey] };

  const value = parsed.data;
  const { data, error } = await publicClient().rpc("submit_listing", {
    p_title: value.title,
    p_description: value.description,
    p_price: value.price,
    p_is_negotiable: value.isNegotiable,
    p_condition: value.condition,
    p_area: value.area,
    p_city: value.city,
    p_category_id: value.categoryId,
    p_contact_name: value.contactName,
    p_contact_phone: value.contactPhone,
    p_contact_whatsapp: value.contactWhatsapp,
  });
  if (error) {
    return {
      error: error.message.includes("phone_pending_exists")
        ? t.errors.submissionPending
        : t.common.genericError,
    };
  }
  return { id: data };
}

/** Records an uploaded submission image, mirroring products' addProductImage. */
export async function submitListingImage(
  submissionId: string,
  imageId: string,
  extension: "webp" | "jpg",
  displayOrder: number,
): Promise<ActionState> {
  const parsed = z
    .object({
      submissionId: z.uuid(),
      imageId: z.uuid(),
      extension: z.enum(["webp", "jpg"]),
      displayOrder: z.number().int().min(0).max(1000),
    })
    .safeParse({ submissionId, imageId, extension, displayOrder });
  if (!parsed.success) return { error: t.common.genericError };

  const { error } = await publicClient().rpc("submit_listing_image", {
    p_submission_id: parsed.data.submissionId,
    p_image_id: parsed.data.imageId,
    p_extension: parsed.data.extension,
    p_display_order: parsed.data.displayOrder,
  });
  if (error) {
    return {
      error: error.message.includes("image_limit_reached")
        ? t.errors.imageLimit
        : t.common.genericError,
    };
  }
  return { ok: true };
}

// ---- Admin: review the queue. ----

function refresh() {
  revalidatePath("/admin/submissions");
  revalidatePath("/admin/products");
  revalidatePath("/", "layout");
}

/** Publishes a pending submission as a real product, copying its images over. */
export async function approveSubmission(_: ActionState, form: FormData): Promise<ActionState> {
  const supabase = await requireAdmin();
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) return { error: t.common.genericError };

  const { data: submission, error: readError } = await supabase
    .from("submissions")
    .select(
      "title, description, price, is_negotiable, condition, area, city, category_id, contact_name, contact_phone, contact_whatsapp, submission_images(id, storage_path, thumbnail_path, display_order)",
    )
    .eq("id", id.data)
    .eq("status", "pending")
    .maybeSingle();
  if (readError) return { error: t.common.genericError };
  if (!submission) return { error: t.common.genericError };

  const { data: productId, error: createError } = await supabase.rpc("save_product", {
    p_id: null,
    p_title: submission.title,
    p_description: submission.description,
    p_price: submission.price,
    p_is_negotiable: submission.is_negotiable,
    p_condition: submission.condition,
    p_area: submission.area,
    p_city: submission.city,
    p_category_id: submission.category_id,
    p_status: "draft",
    p_contact_name: submission.contact_name,
    p_contact_phone: submission.contact_phone,
    p_contact_whatsapp: submission.contact_whatsapp,
  });
  if (createError || !productId) return { error: t.common.genericError };

  // Copy each file into the public bucket under the new product's folder. A file that fails to
  // copy is simply left off the product -- the admin can add images from the edit page afterward,
  // the same recoverable gap the admin form itself tolerates on a partial upload failure.
  const source = supabase.storage.from(SUBMISSION_BUCKET);
  const target = supabase.storage.from(IMAGE_BUCKET);
  let order = 0;
  for (const image of submission.submission_images.sort(
    (a, b) => a.display_order - b.display_order,
  )) {
    const extension = image.storage_path.endsWith(".webp") ? "webp" : "jpg";
    const base = `${productId}/${image.id}`;
    const pairs = [
      { from: image.storage_path, to: `${base}.${extension}` },
      { from: image.thumbnail_path, to: `${base}-thumb.${extension}` },
    ];

    let copied = true;
    for (const { from, to } of pairs) {
      const { data: file, error: downloadError } = await source.download(from);
      if (downloadError || !file) {
        copied = false;
        break;
      }
      const { error: uploadError } = await target.upload(to, file, {
        contentType: file.type,
        cacheControl: "31536000",
      });
      if (uploadError) {
        copied = false;
        break;
      }
    }
    if (copied) {
      await supabase.from("product_images").insert({
        id: image.id,
        product_id: productId,
        storage_path: pairs[0].to,
        thumbnail_path: pairs[1].to,
        display_order: order++,
      });
    }
  }

  const { error: publishError } = await supabase
    .from("products")
    .update({ status: "published" })
    .eq("id", productId);
  if (publishError) return { error: t.common.genericError };

  const paths = submission.submission_images.flatMap((image) => [
    image.storage_path,
    image.thumbnail_path,
  ]);
  if (paths.length > 0) await source.remove(paths);
  await supabase.from("submission_images").delete().eq("submission_id", id.data);
  await supabase
    .from("submissions")
    .update({ status: "approved", product_id: productId, reviewed_at: new Date().toISOString() })
    .eq("id", id.data);

  refresh();
  return { ok: true };
}

export async function rejectSubmission(_: ActionState, form: FormData): Promise<ActionState> {
  const supabase = await requireAdmin();
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) return { error: t.common.genericError };
  const reason =
    String(form.get("reason") ?? "")
      .trim()
      .slice(0, 300) || null;

  const { data: images } = await supabase
    .from("submission_images")
    .select("storage_path, thumbnail_path")
    .eq("submission_id", id.data);
  if (images && images.length > 0) {
    await supabase.storage
      .from(SUBMISSION_BUCKET)
      .remove(images.flatMap((image) => [image.storage_path, image.thumbnail_path]));
  }
  await supabase.from("submission_images").delete().eq("submission_id", id.data);

  const { error } = await supabase
    .from("submissions")
    .update({ status: "rejected", reject_reason: reason, reviewed_at: new Date().toISOString() })
    .eq("id", id.data)
    .eq("status", "pending");
  if (error) return { error: t.common.genericError };

  refresh();
  return { ok: true };
}
