import Link from "next/link";
import { t } from "@/i18n";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md space-y-4 px-4 py-24 text-center">
      <p className="text-lg">{t.product.notFound}</p>
      <Link href="/" className="btn-primary">
        {t.common.home}
      </Link>
    </div>
  );
}
