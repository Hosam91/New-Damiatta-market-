import type { PreparedImage } from "@/features/products/image-processing";
import { SUBMISSION_BUCKET } from "@/lib/storage";
import { createClient } from "@/lib/supabase/client";
import { submitListingImage } from "./actions";

/** Mirrors products/upload.ts's uploadImage, targeting the private submissions bucket. */
export async function uploadSubmissionImage(
  submissionId: string,
  image: PreparedImage,
  displayOrder: number,
) {
  const bucket = createClient().storage.from(SUBMISSION_BUCKET);
  const base = `${submissionId}/${image.id}`;
  const files = [
    { path: `${base}.${image.extension}`, blob: image.full },
    { path: `${base}-thumb.${image.extension}`, blob: image.thumbnail },
  ];

  try {
    for (const { path, blob } of files) {
      const { error } = await bucket.upload(path, blob, { contentType: blob.type });
      if (error) throw error;
    }
    const result = await submitListingImage(submissionId, image.id, image.extension, displayOrder);
    if (result.error) throw new Error(result.error);
    return true;
  } catch {
    await bucket.remove(files.map((file) => file.path));
    return false;
  }
}
