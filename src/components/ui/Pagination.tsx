import Link from "next/link";
import { t } from "@/i18n";

type Props = {
  page: number;
  total: number;
  pageSize: number;
  basePath: string;
  params: Record<string, string>;
};

export function Pagination({ page, total, pageSize, basePath, params }: Props) {
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return null;

  const href = (target: number) => {
    const query = new URLSearchParams(params);
    if (target > 1) query.set("page", String(target));
    return query.size ? `${basePath}?${query}` : basePath;
  };

  return (
    <nav className="mt-8 flex items-center justify-center gap-4">
      {page > 1 && (
        <Link className="btn-outline" href={href(page - 1)}>
          {t.common.previous}
        </Link>
      )}
      <span className="text-muted text-sm">
        {page} / {pages}
      </span>
      {page < pages && (
        <Link className="btn-outline" href={href(page + 1)}>
          {t.common.next}
        </Link>
      )}
    </nav>
  );
}
