import type { Metadata } from "next";
import { t } from "@/i18n";

export const metadata: Metadata = { title: t.admin.title, robots: { index: false, follow: false } };

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
