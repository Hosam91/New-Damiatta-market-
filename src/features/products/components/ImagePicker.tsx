"use client";

import { t } from "@/i18n";
import { MAX_IMAGES } from "@/lib/storage";

type Props = {
  images: { id: string; src: string; onRemove: () => void }[];
  mainId: string | null;
  disabled: boolean;
  onMain: (id: string) => void;
  onAdd: (files: File[]) => void;
};

export function ImagePicker({ images, mainId, disabled, onMain, onAdd }: Props) {
  return (
    <fieldset className="space-y-3">
      <legend className="label">{t.form.images}</legend>
      <p className="text-muted text-sm">{t.form.imagesHint}</p>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {images.map((image) => (
          <li key={image.id} className="border-border overflow-hidden rounded-xl border">
            <img src={image.src} alt="" className="aspect-square w-full object-cover" />
            <div className="flex items-center justify-between gap-1 p-2 text-xs">
              {image.id === mainId ? (
                <span className="badge">{t.form.main}</span>
              ) : (
                <button
                  type="button"
                  className="min-h-8 cursor-pointer underline"
                  disabled={disabled}
                  onClick={() => onMain(image.id)}
                >
                  {t.form.setMain}
                </button>
              )}
              <button
                type="button"
                className="text-danger min-h-8 cursor-pointer font-bold"
                disabled={disabled}
                onClick={image.onRemove}
              >
                {t.form.remove}
              </button>
            </div>
          </li>
        ))}
      </ul>

      {images.length < MAX_IMAGES && (
        <label className="btn-outline">
          {t.form.addImages}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            disabled={disabled}
            onChange={(event) => {
              onAdd(Array.from(event.target.files ?? []));
              event.target.value = "";
            }}
          />
        </label>
      )}
    </fieldset>
  );
}
