import { createClient } from "@/lib/supabase/client";
import { IMAGE_BUCKET } from "@/lib/storage";
import { addProductImage } from "./actions";
import type { PreparedImage } from "./image-processing";

/** Uploads both sizes and records them. Returns false and leaves no files behind on failure. */
export async function uploadImage(productId: string, image: PreparedImage, displayOrder: number) {
  const bucket = createClient().storage.from(IMAGE_BUCKET);
  const base = `${productId}/${image.id}`;
  const files = [
    { path: `${base}.${image.extension}`, blob: image.full },
    { path: `${base}-thumb.${image.extension}`, blob: image.thumbnail },
  ];

  try {
    for (const { path, blob } of files) {
      const { error } = await bucket.upload(path, blob, {
        contentType: blob.type,
        cacheControl: "31536000", // names are random, so files never change
      });
      if (error) throw error;
    }
    const result = await addProductImage(productId, image.id, image.extension, displayOrder);
    if (result.error) throw new Error(result.error);
    return true;
  } catch {
    await bucket.remove(files.map((file) => file.path));
    return false;
  }
}
