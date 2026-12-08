import { t } from "@/i18n";

const priceFormat = new Intl.NumberFormat("ar-EG", { maximumFractionDigits: 2 });

export function formatPrice(price: number | null): string {
  return price === null
    ? t.product.priceOnContact
    : `${priceFormat.format(price)} ${t.common.currency}`;
}
