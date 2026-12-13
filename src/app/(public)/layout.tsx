import Link from "next/link";
import { AdvertiseButton } from "@/components/layout/AdvertiseButton";
import { Logo } from "@/components/ui/Logo";
import { getAdminWhatsapp } from "@/features/settings/queries";
import { VisitTracker } from "@/features/visits/VisitTracker";
import { t } from "@/i18n";
import { publicClient } from "@/lib/supabase/public";

// Listings and settings must reflect dashboard changes immediately.
export const dynamic = "force-dynamic";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  // A settings failure must not take down the whole site; the button is just hidden.
  const phone = await getAdminWhatsapp(publicClient()).catch(() => null);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="bg-primary text-on-primary border-accent border-b-4">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-4">
          <Link href="/" aria-label={t.site.name}>
            <Logo className="size-12" />
          </Link>
          <div className="flex-1">
            <Link href="/" className="text-2xl font-extrabold">
              {t.site.name}
            </Link>
            <p className="text-sm opacity-80">{t.site.tagline}</p>
          </div>
          <Link href="/sell" className="btn-outline bg-surface shrink-0">
            {t.site.sell}
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
      {/* Extra bottom padding keeps the floating button clear of the footer text. */}
      <footer className="border-border text-muted border-t px-4 pt-5 pb-5 text-center text-balance sm:pb-24 text-sm">
        {t.site.footer}
      </footer>
      {phone && <AdvertiseButton phone={phone} />}
      <VisitTracker />
    </div>
  );
}
