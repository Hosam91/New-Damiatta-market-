import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FacebookIcon, PhoneIcon, WhatsappIcon } from "@/components/ui/Icons";
import { JsonLd } from "@/components/ui/JsonLd";
import { Gallery } from "@/features/products/components/Gallery";
import { getPublicProduct } from "@/features/products/queries";
import { t } from "@/i18n";
import { siteUrl } from "@/lib/env";
import { placeLabel } from "@/lib/cities";
import { formatPrice } from "@/lib/format";
import { facebookShareLink, whatsappLink, whatsappShareLink } from "@/lib/links";
import { localPhone } from "@/lib/phone";
import { imageUrl } from "@/lib/storage";
import { defaultShareImage } from "@/lib/share";

export async function generateMetadata({ params }: PageProps<"/products/[id]">): Promise<Metadata> {
  const product = await getPublicProduct((await params).id);
  if (!product) return { title: t.product.notFound };

  const price = product.status === "sold" ? t.product.sold : formatPrice(product.price);
  const title = `${product.title} مستعمل في دمياط - ${price}`;
  const description = product.description.slice(0, 160);
  const image = product.product_images[0];

  return {
    title,
    description,
    alternates: { canonical: `/products/${product.id}` },
    openGraph: {
      title,
      description,
      url: `/products/${product.id}`,
      siteName: t.site.name,
      locale: "ar_EG",
      type: "website",
      images: image
        ? [{ url: imageUrl(image.storage_path), alt: product.title }]
        : [defaultShareImage],
    },
  };
}

export default async function ProductPage({ params }: PageProps<"/products/[id]">) {
  const product = await getPublicProduct((await params).id);
  if (!product) notFound();

  const sold = product.status === "sold";
  // The database also hides contacts of sold products (RLS).
  const contact = sold ? null : product.product_contacts;
  const url = `${siteUrl()}/products/${product.id}`;
  const shareText = `${product.title} - ${formatPrice(product.price)}\n${url}`;
  const external = { target: "_blank", rel: "noopener noreferrer" };

  const details = [
    [t.product.category, product.categories?.name],
    [t.product.condition, t.product.conditions[product.condition]],
    [t.product.area, placeLabel(product.city, product.area)],
  ] as const;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.title,
          description: product.description,
          category: product.categories?.name,
          image: product.product_images.map((image) => imageUrl(image.storage_path)),
          offers:
            product.price === null
              ? undefined
              : {
                  "@type": "Offer",
                  url,
                  price: product.price,
                  priceCurrency: "EGP",
                  itemCondition: `https://schema.org/${
                    product.condition === "like_new" && product.source_url
                      ? "NewCondition"
                      : "UsedCondition"
                  }`,
                  availability: `https://schema.org/${sold ? "SoldOut" : "InStock"}`,
                },
        }}
      />
      <Link href="/" className="text-muted mb-4 inline-block text-sm underline">
        {t.common.home}
      </Link>
      <article className="grid items-start gap-6 lg:grid-cols-2">
        <Gallery
          title={product.title}
          images={product.product_images.map((image) => ({
            id: image.id,
            src: imageUrl(image.storage_path),
            thumbnail: imageUrl(image.thumbnail_path),
          }))}
        />

        <div className="space-y-5">
          <header className="space-y-2">
            {sold && <span className="badge">{t.product.sold}</span>}
            <h1 className="text-2xl font-extrabold">{product.title}</h1>
            <p className="text-primary text-2xl font-extrabold">{formatPrice(product.price)}</p>
            {product.is_negotiable && !sold && (
              <span className="badge">{t.product.negotiable}</span>
            )}
          </header>

          <div className="flex flex-wrap gap-2">
            <a className="btn-outline" href={facebookShareLink(url)} {...external}>
              <span className="text-facebook">
                <FacebookIcon />
              </span>
              {t.product.shareFacebook}
            </a>
            <a className="btn-outline" href={whatsappShareLink(shareText)} {...external}>
              <span className="text-whatsapp">
                <WhatsappIcon />
              </span>
              {t.product.shareWhatsapp}
            </a>
          </div>

          {sold && <p className="card text-muted p-4">{t.product.soldNote}</p>}

          {!sold && !contact && product.source_url && (
            <section className="card space-y-3 p-4">
              <p className="text-muted text-sm">{t.product.importedNote}</p>
              <a className="btn-primary w-full" href={product.source_url} {...external}>
                {t.product.viewOnDubizzle}
              </a>
            </section>
          )}

          {contact && (
            <section className="card space-y-3 p-4">
              <h2 className="font-bold">
                {t.product.seller}
                {contact.contact_name ? `: ${contact.contact_name}` : ""}
              </h2>
              <div className="flex flex-col gap-2 sm:flex-row">
                {contact.contact_whatsapp && (
                  <a
                    className="btn bg-whatsapp text-on-brand flex-1"
                    href={whatsappLink(
                      contact.contact_whatsapp,
                      `${t.product.sellerMessage} ${product.title}\n${url}`,
                    )}
                    {...external}
                  >
                    <WhatsappIcon />
                    {t.product.contactSeller}
                  </a>
                )}
                <a className="btn-outline flex-1" href={`tel:${contact.contact_phone}`}>
                  <PhoneIcon />
                  {t.product.callSeller}
                  <bdi dir="ltr">{localPhone(contact.contact_phone)}</bdi>
                </a>
              </div>
            </section>
          )}

          <dl className="card divide-border divide-y px-4">
            {details.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 py-3">
                <dt className="text-muted">{label}</dt>
                <dd className="font-bold">{value}</dd>
              </div>
            ))}
          </dl>

          <section>
            <h2 className="mb-2 font-bold">{t.product.description}</h2>
            <p className="leading-8 whitespace-pre-line">{product.description}</p>
          </section>
        </div>
      </article>
    </>
  );
}
