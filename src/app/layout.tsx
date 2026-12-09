import "@fontsource-variable/cairo";
import "./globals.css";
import type { Metadata } from "next";
import { locale, t } from "@/i18n";
import { siteUrl } from "@/lib/env";
import { defaultShareImage } from "@/lib/share";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: t.seo.homeTitle, template: `%s | ${t.site.name}` },
  description: t.site.description,
  openGraph: {
    siteName: t.site.name,
    locale: "ar_EG",
    type: "website",
    images: [defaultShareImage],
  },
  // Set GOOGLE_SITE_VERIFICATION in the host to verify ownership in Google Search Console.
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={locale.lang} dir={locale.dir}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
