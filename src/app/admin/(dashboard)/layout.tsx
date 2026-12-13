import Link from "next/link";
import { logout } from "@/features/auth/actions";
import { requireAdmin } from "@/features/auth/guard";
import { t } from "@/i18n";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const links = [
    ["/admin/products", t.admin.products],
    ["/admin/submissions", t.admin.submissions],
    ["/admin/visits", t.visits.title],
    ["/admin/categories", t.admin.categories],
    ["/admin/settings", t.admin.settings],
    ["/", t.admin.viewSite],
  ] as const;

  return (
    <>
      <header className="bg-primary text-on-primary border-accent border-b-4">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-4">
          <strong className="text-lg">{t.admin.title}</strong>
          <nav className="flex flex-wrap gap-4 text-sm">
            {links.map(([href, label]) => (
              <Link key={href} href={href} className="py-2 hover:underline">
                {label}
              </Link>
            ))}
          </nav>
          <form action={logout} className="ms-auto">
            <button className="btn-outline">{t.admin.logout}</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </>
  );
}
