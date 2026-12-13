"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { t, type ErrorKey } from "@/i18n";
import { CITIES, type City } from "@/lib/cities";
import { imageUrl, MAX_IMAGES } from "@/lib/storage";
import { localPhone } from "@/lib/phone";
import type { ProductCondition, ProductStatus } from "@/types/database";
import { deleteProductImage, saveProduct, setMainImage } from "../actions";
import { ImageError, prepareImage, type PreparedImage } from "../image-processing";
import type { AdminProduct } from "../queries";
import { productSchema, type ProductInput } from "../schema";
import { uploadImage } from "../upload";
import { ImagePicker } from "./ImagePicker";

type Props = { categories: { id: string; name: string }[]; product?: AdminProduct };

export function ProductForm({ categories, product }: Props) {
  const router = useRouter();
  const [productId, setProductId] = useState(product?.id ?? null);
  const [pending, setPending] = useState<PreparedImage[]>([]);
  const [mainId, setMainId] = useState<string | null>(null);
  const [busy, setBusy] = useState<"processing" | "saving" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const existing = product?.product_images ?? [];
  const contact = product?.product_contacts;
  const total = existing.length + pending.length;
  const main = mainId ?? existing[0]?.id ?? pending[0]?.id ?? null;

  async function addFiles(files: File[]) {
    setError(null);
    setBusy("processing");
    const room = MAX_IMAGES - total;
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

  async function removeExisting(id: string) {
    if (!window.confirm(t.admin.confirmDeleteImage)) return;
    setBusy("saving");
    const result = await deleteProductImage(id);
    setError(result.error ?? null);
    if (mainId === id) setMainId(null);
    router.refresh();
    setBusy(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const status = (submitter?.value || "draft") as ProductStatus;
    const form = new FormData(event.currentTarget);
    const field = (name: string) => String(form.get(name) ?? "");

    const input: ProductInput = {
      title: field("title"),
      description: field("description"),
      price: field("price"),
      isNegotiable: form.get("isNegotiable") === "on",
      condition: field("condition") as ProductCondition,
      city: field("city") as City,
      area: field("area"),
      categoryId: field("categoryId"),
      status,
      contactName: field("contactName"),
      contactPhone: field("contactPhone"),
      contactWhatsapp: field("contactWhatsapp"),
    };
    const checked = productSchema.safeParse(input);
    if (!checked.success) {
      setError(t.errors[checked.error.issues[0].message as ErrorKey]);
      return;
    }

    setError(null);
    setBusy("saving");
    try {
      // A new listing stays hidden until all of its images have been uploaded.
      const publishLater =
        status === "published" && pending.length > 0 && product?.status !== "published";
      const saved = await saveProduct(
        productId,
        publishLater ? { ...input, status: "draft" } : input,
      );
      if ("error" in saved) {
        setError(saved.error);
        return;
      }
      setProductId(saved.id);

      let order = existing.reduce((max, image) => Math.max(max, image.display_order + 1), 0);
      const failed: PreparedImage[] = [];
      for (const image of pending) {
        if (!(await uploadImage(saved.id, image, order++))) failed.push(image);
      }
      setPending(failed);
      if (failed.length > 0) {
        setError(t.errors.upload);
        router.refresh();
        return;
      }

      if (mainId) await setMainImage(mainId);
      if (publishLater) {
        const published = await saveProduct(saved.id, input);
        if ("error" in published) {
          setError(published.error);
          return;
        }
      }
      router.push("/admin/products");
      router.refresh();
    } catch {
      setError(t.common.genericError);
    } finally {
      setBusy(null);
    }
  }

  return (
    <form onSubmit={submit} className="card max-w-3xl space-y-5 p-5">
      <label className="block">
        <span className="label">{t.form.title}</span>
        <input
          className="field"
          name="title"
          defaultValue={product?.title}
          required
          maxLength={120}
        />
      </label>
      <label className="block">
        <span className="label">{t.form.description}</span>
        <textarea
          className="field min-h-32"
          name="description"
          defaultValue={product?.description}
          required
          maxLength={4000}
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          <span className="label">{t.form.price}</span>
          <input
            className="field"
            name="price"
            inputMode="decimal"
            dir="ltr"
            defaultValue={product?.price ?? ""}
          />
        </label>
        <label className="flex items-center gap-2 self-end py-2">
          <input
            type="checkbox"
            name="isNegotiable"
            className="accent-primary size-5"
            defaultChecked={product?.is_negotiable}
          />
          {t.form.negotiable}
        </label>
        <label>
          <span className="label">{t.form.category}</span>
          <select
            className="field"
            name="categoryId"
            defaultValue={product?.category_id ?? ""}
            required
          >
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
          <select className="field" name="condition" defaultValue={product?.condition ?? "good"}>
            {Object.entries(t.product.conditions).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">{t.form.city}</span>
          <select className="field" name="city" defaultValue={product?.city ?? ""} required>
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
          <input
            className="field"
            name="area"
            defaultValue={product?.area}
            required
            maxLength={80}
          />
        </label>
        <label>
          <span className="label">{t.form.contactName}</span>
          <input
            className="field"
            name="contactName"
            defaultValue={contact?.contact_name ?? ""}
            maxLength={80}
          />
        </label>
        <label>
          <span className="label">{t.form.contactPhone}</span>
          <input
            className="field"
            name="contactPhone"
            type="tel"
            dir="ltr"
            required
            defaultValue={contact ? localPhone(contact.contact_phone) : ""}
          />
        </label>
        <label>
          <span className="label">{t.form.contactWhatsapp}</span>
          <input
            className="field"
            name="contactWhatsapp"
            type="tel"
            dir="ltr"
            defaultValue={contact?.contact_whatsapp ? localPhone(contact.contact_whatsapp) : ""}
          />
        </label>
      </div>

      <ImagePicker
        images={[
          ...existing.map((image) => ({
            id: image.id,
            src: imageUrl(image.thumbnail_path),
            onRemove: () => removeExisting(image.id),
          })),
          ...pending.map((image) => ({
            id: image.id,
            src: image.previewUrl,
            onRemove: () => removePending(image.id),
          })),
        ]}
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
          {busy === "processing" ? t.form.processing : t.form.saving}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button className="btn-primary" value="published" disabled={busy !== null}>
          {t.form.publish}
        </button>
        <button className="btn-outline" value="draft" disabled={busy !== null}>
          {t.form.saveDraft}
        </button>
        {product && (
          <button className="btn-outline" value="sold" disabled={busy !== null}>
            {t.form.markSold}
          </button>
        )}
      </div>
    </form>
  );
}
