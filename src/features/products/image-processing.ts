import imageCompression from "browser-image-compression";
import type { ErrorKey } from "@/i18n";

export type PreparedImage = {
  id: string;
  full: Blob;
  thumbnail: Blob;
  extension: "webp" | "jpg";
  previewUrl: string;
};

const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
const MAX_INPUT_BYTES = 20 * 1024 * 1024;

export class ImageError extends Error {
  constructor(public readonly key: ErrorKey) {
    super(key);
  }
}

// Some browsers (older Safari) cannot encode WebP, so fall back to JPEG.
const canEncodeWebp = () =>
  document.createElement("canvas").toDataURL("image/webp").startsWith("data:image/webp");

export async function prepareImage(file: File): Promise<PreparedImage> {
  if (!ACCEPTED.includes(file.type)) throw new ImageError("imageType");
  if (file.size > MAX_INPUT_BYTES) throw new ImageError("imageTooBig");

  const webp = canEncodeWebp();
  const fileType = webp ? "image/webp" : "image/jpeg";
  const resize = (maxWidthOrHeight: number, maxSizeMB: number) =>
    imageCompression(file, {
      maxWidthOrHeight,
      maxSizeMB,
      fileType,
      initialQuality: 0.85,
      // The library's web worker loads its code from a third-party CDN, so keep it off.
      useWebWorker: false,
    });

  try {
    const full = await resize(1600, 0.3);
    const thumbnail = await resize(400, 0.04);
    return {
      id: crypto.randomUUID(),
      full,
      thumbnail,
      extension: webp ? "webp" : "jpg",
      previewUrl: URL.createObjectURL(thumbnail),
    };
  } catch {
    throw new ImageError("imageProcess");
  }
}
