import { supabaseUrl } from "@/lib/env";

export const IMAGE_BUCKET = "product-images";
/** Private bucket for images attached to a pending submission, not yet public. */
export const SUBMISSION_BUCKET = "submission-images";
export const MAX_IMAGES = 6;

export const imageUrl = (path: string) =>
  `${supabaseUrl()}/storage/v1/object/public/${IMAGE_BUCKET}/${path}`;
