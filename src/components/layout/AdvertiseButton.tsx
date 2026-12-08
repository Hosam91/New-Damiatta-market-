import { MegaphoneIcon } from "@/components/ui/Icons";
import { t } from "@/i18n";
import { whatsappLink } from "@/lib/links";

/**
 * "List your item" button, always visible. A bottom bar on phones, so it never sits on top of
 * another button, and a floating corner button on larger screens.
 * Deliberately styled unlike the seller contact button.
 */
export function AdvertiseButton({ phone }: { phone: string }) {
  return (
    <div className="border-border bg-surface sticky bottom-0 z-40 border-t px-4 py-2 sm:fixed sm:end-4 sm:bottom-4 sm:border-0 sm:bg-transparent sm:p-0">
      <a
        href={whatsappLink(phone, t.site.advertiseMessage)}
        target="_blank"
        rel="noopener noreferrer"
        className="btn bg-primary text-on-primary border-accent shadow-card w-full border-2"
      >
        <MegaphoneIcon />
        {t.site.advertise}
      </a>
    </div>
  );
}
