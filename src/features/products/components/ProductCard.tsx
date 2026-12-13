import Link from "next/link";
import { t } from "@/i18n";
import { placeLabel } from "@/lib/cities";
import { formatPrice } from "@/lib/format";
import { imageUrl } from "@/lib/storage";
import type { ProductCardData } from "../queries";

export function ProductCard({ product, eager }: { product: ProductCardData; eager: boolean }) {
  const image = product.product_images[0];
  return (
    <Link
      href={`/products/${product.id}`}
      className="card hover:border-accent group flex h-full flex-col overflow-hidden transition"
    >
      {/* overflow-hidden keeps the 4:3 frame fixed: without it a tall photo stretches the card. */}
      <div className="bg-accent-soft text-accent-text flex aspect-[4/3] items-center justify-center overflow-hidden text-sm">
        {image ? (
          <img
            src={imageUrl(image.thumbnail_path)}
            alt={product.title}
            loading={eager ? "eager" : "lazy"}
            className="size-full object-cover"
          />
        ) : (
          t.product.noImage
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <h2 className="group-hover:text-primary line-clamp-2 text-sm font-bold sm:text-base">
          {product.title}
        </h2>
        <p className="text-primary text-base font-extrabold sm:text-lg">
          {formatPrice(product.price)}
        </p>
        <p className="text-muted mt-auto text-xs">
          {product.categories?.name} · {t.product.conditions[product.condition]}
        </p>
        <p className="text-muted text-xs">{placeLabel(product.city, product.area)}</p>
      </div>
    </Link>
  );
}
