"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ImagePicker } from "@/features/products/components/ImagePicker";
import { ImageError, prepareImage, type PreparedImage } from "@/features/products/image-processing";
import { t, type ErrorKey } from "@/i18n";
import { CITIES, type City } from "@/lib/cities";
import { MAX_IMAGES } from "@/lib/storage";
import { submitListing } from "../actions";
import { submissionSchema, type SubmissionInput } from "../schema";
import { uploadSubmissionImage } from "../upload";

type Props = { categories: { id: string; name: string }[] };

export function SubmissionForm({ categories }: Props) {
  // Set once per mounted form instance, used to reject a submission sent implausibly fast.
  const [renderedAt] = useState(() => Date.now());

  const [pending, setPending] = useState<PreparedImage[]>([]);
  const [mainId, setMainId] = useState<string | null>(null);
  const [busy, setBusy] = useState<"processing" | "saving" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const main = mainId ?? pending[0]?.id ?? null;

  async function addFiles(files: File[]) {
    setError(null);
    setBusy("processing");
    const room = MAX_IMAGES - pending.length;
    if (files.length > room) setError(t.errors.imageLimit);
    for (const file of files.slice(0, room)) {
      try {
        const image = await prepareImage(file);
        setPending((list) => [...list, image]);
      } catch (cause) {
        setError(t.errors[cause instanceof ImageError ? cause.key : "imageProcess"]);
      }
    }
    setBusy(null);
  }

  function removePending(id: string) {
    setPending((list) => list.filter((image) => image.id !== id));
    if (mainId === id) setMainId(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const field = (name: string) => String(form.get(name) ?? "");

    const input: SubmissionInput = {
      title: field("title"),
      description: field("description"),
      price: field("price"),
      isNegotiable: form.get("isNegotiable") === "on",
      condition: field("condition") as SubmissionInput["condition"],
      city: field("city") as City,
      area: field("area"),
      categoryId: field("categoryId"),
      contactName: field("contactName"),
      contactPhone: field("contactPhone"),
      contactWhatsapp: field("contactWhatsapp"),
    };
    const checked = submissionSchema.safeParse(input);
    if (!checked.success) {
      setError(t.errors[checked.error.issues[0].message as ErrorKey]);
      return;
    }

    setError(null);
    setBusy("saving");
    try {
      const saved = await submitListing(input, {
        honeypot: field("company"),
        renderedAt,
      });
      if ("error" in saved) {
        setError(saved.error);
        return;
      }
      if (saved.id) {
        let order = 0;
        for (const image of pending) {
          await uploadSubmissionImage(saved.id, image, order++);
        }
      }
      setDone(true);
    } catch {
      setError(t.common.genericError);
    } finally {
      setBusy(null);
    }
  }

  if (done) {
    return (
      <div className="card max-w-3xl space-y-4 p-6 text-center">
        <h2 className="text-lg font-extrabold">{t.submit.successTitle}</h2>
        <p className="text-muted">{t.submit.successBody}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <button type="button" className="btn-outline" onClick={() => window.location.reload()}>
            {t.submit.addAnother}
          </button>
          <Link className="btn-primary" href="/">
            {t.submit.backHome}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card max-w-3xl space-y-5 p-5">
      <p className="text-muted text-sm">{t.submit.pageIntro}</p>

      {/* Honeypot: real visitors never see or fill this field; a bot filling every field often does. */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-9999px", top: 0 }}>
        <label>
          Company
          <input type="text" name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <label className="block">
        <span className="label">{t.form.title}</span>
        <input className="field" name="title" required maxLength={120} />
      </label>
      <label className="block">
        <span className="label">{t.form.description}</span>
        <textarea className="field min-h-32" name="description" required maxLength={4000} />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          <span className="label">{t.form.price}</span>
          <input className="field" name="price" inputMode="decimal" dir="ltr" />
        </label>
        <label className="flex items-center gap-2 self-end py-2">
          <input type="checkbox" name="isNegotiable" className="accent-primary size-5" />
          {t.form.negotiable}
        </label>
        <label>
          <span className="label">{t.form.category}</span>
          <select className="field" name="categoryId" defaultValue="" required>
            <option value="" disabled>
              {t.form.chooseCategory}
            </option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">{t.form.condition}</span>
          <select className="field" name="condition" defaultValue="good">
            {Object.entries(t.product.conditions).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">{t.form.city}</span>
          <select className="field" name="city" defaultValue={""} required>
            <option value="" disabled>
              {t.form.chooseCity}
            </option>
            {CITIES.map((city) => (
              <option key={city.slug} value={city.slug}>
                {city.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">{t.form.area}</span>
          <input className="field" name="area" required maxLength={80} />
        </label>
        <label>
          <span className="label">{t.form.contactName}</span>
          <input className="field" name="contactName" maxLength={80} />
        </label>
        <label>
          <span className="label">{t.form.contactPhone}</span>
          <input className="field" name="contactPhone" type="tel" dir="ltr" required />
        </label>
        <label>
          <span className="label">{t.form.contactWhatsapp}</span>
          <input className="field" name="contactWhatsapp" type="tel" dir="ltr" />
        </label>
      </div>

      <ImagePicker
        images={pending.map((image) => ({
          id: image.id,
          src: image.previewUrl,
          onRemove: () => removePending(image.id),
        }))}
        mainId={main}
        disabled={busy !== null}
        onMain={setMainId}
        onAdd={addFiles}
      />

      {error && (
        <p role="alert" className="bg-danger-soft text-danger rounded-xl p-3 text-sm">
          {error}
        </p>
      )}
      {busy && (
        <p role="status" className="text-muted text-sm">
          {busy === "processing" ? t.form.processing : t.submit.submitting}
        </p>
      )}

      <button className="btn-primary" disabled={busy !== null}>
        {busy === "saving" ? t.submit.submitting : t.submit.submit}
      </button>
    </form>
  );
}
