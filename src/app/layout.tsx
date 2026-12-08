import "@fontsource-variable/cairo";
import "./globals.css";
import type { Metadata } from "next";
import { locale, t } from "@/i18n";
import { siteUrl } from "@/lib/env";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: t.site.name, template: `%s | ${t.site.name}` },
  description: t.site.description,
  openGraph: { siteName: t.site.name, locale: "ar_EG", type: "website" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={locale.lang} dir={locale.dir}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
