import { requireAdmin } from "@/features/auth/guard";
import { placeLabel } from "@/lib/cities";
import { ApproveForm, RejectForm } from "@/features/submissions/components/ReviewActions";
import { listPendingSubmissions, signSubmissionThumbnails } from "@/features/submissions/queries";
import { t } from "@/i18n";
import { formatPrice } from "@/lib/format";
import { localPhone } from "@/lib/phone";

export default async function SubmissionsPage() {
  const supabase = await requireAdmin();
  const submissions = await listPendingSubmissions(supabase);
  const urlByPath = await signSubmissionThumbnails(
    supabase,
    submissions.flatMap((submission) =>
      submission.submission_images.map((image) => image.thumbnail_path),
    ),
  );

  return (
    <>
      <h1 className="mb-4 flex items-center gap-2 text-xl font-extrabold">
        {t.admin.submissions}
        {submissions.length > 0 && <span className="badge">{submissions.length}</span>}
      </h1>

      {submissions.length === 0 ? (
        <p className="card text-muted p-10 text-center">{t.admin.noSubmissions}</p>
      ) : (
        <ul className="space-y-4">
          {submissions.map((submission) => (
            <li key={submission.id} className="card space-y-3 p-4">
              <div className="flex flex-wrap gap-4">
                <div className="flex flex-wrap gap-2">
                  {submission.submission_images.length === 0 && (
                    <div className="bg-accent-soft text-muted flex size-20 shrink-0 items-center justify-center rounded-xl text-center text-xs">
                      {t.product.noImage}
                    </div>
                  )}
                  {submission.submission_images.map((image) => {
                    const url = urlByPath.get(image.thumbnail_path);
                    return url ? (
                      <img
                        key={image.id}
                        src={url}
                        alt=""
                        className="size-20 shrink-0 rounded-xl object-cover"
                      />
                    ) : null;
                  })}
                </div>
                <div className="min-w-48 flex-1">
                  <p className="font-bold">{submission.title}</p>
                  <p className="text-muted text-sm">
                    {formatPrice(submission.price)} · {submission.categories?.name} ·{" "}
                    {placeLabel(submission.city, submission.area)}
                  </p>
                  <p className="mt-1 text-sm">{submission.description}</p>
                  <p className="text-muted mt-1 text-sm">
                    {submission.contact_name ? `${submission.contact_name} · ` : ""}
                    {localPhone(submission.contact_phone)}
                    {submission.contact_whatsapp &&
                      ` · واتساب ${localPhone(submission.contact_whatsapp)}`}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <ApproveForm id={submission.id} />
                <RejectForm id={submission.id} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
