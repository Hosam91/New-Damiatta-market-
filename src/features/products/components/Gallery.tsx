"use client";

import { useState } from "react";
import { t } from "@/i18n";

type Image = { id: string; src: string; thumbnail: string };

export function Gallery({ images, title }: { images: Image[]; title: string }) {
  const [index, setIndex] = useState(0);
  const selected = images[index] ?? images[0];

  if (!selected) {
    return (
      <div className="card bg-accent-soft text-accent-text flex aspect-[4/3] items-center justify-center">
        {t.product.noImage}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="card overflow-hidden">
        <img src={selected.src} alt={title} className="aspect-[4/3] w-full object-contain" />
      </div>
      {images.length > 1 && (
        <ul className="flex gap-2 overflow-x-auto pb-1">
          {images.map((image, position) => (
            <li key={image.id} className="shrink-0">
              <button
                type="button"
                onClick={() => setIndex(position)}
                aria-label={`${title} ${position + 1}`}
                aria-current={position === index}
                className="border-border aria-[current=true]:border-accent cursor-pointer overflow-hidden rounded-xl border-2"
              >
                <img src={image.thumbnail} alt="" loading="lazy" className="size-18 object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
