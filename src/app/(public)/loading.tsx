import { t } from "@/i18n";

export default function Loading() {
  return (
    <p role="status" className="text-muted py-20 text-center">
      {t.common.loading}
    </p>
  );
}
