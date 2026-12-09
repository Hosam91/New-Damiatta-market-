import type { Metadata } from "next";
import { listCategories } from "@/features/categories/queries";
import { SubmissionForm } from "@/features/submissions/components/SubmissionForm";
import { t } from "@/i18n";
import { publicClient } from "@/lib/supabase/public";

export const metadata: Metadata = { title: t.submit.pageTitle };

export default async function SellPage() {
  const categories = await listCategories(publicClient());
  return (
    <>
      <h1 className="mb-4 text-xl font-extrabold">{t.submit.pageTitle}</h1>
      <SubmissionForm categories={categories} />
    </>
  );
}
