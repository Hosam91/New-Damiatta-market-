import { requireAdmin } from "@/features/auth/guard";
import { getAdminWhatsapp } from "@/features/settings/queries";
import { SettingsForm } from "@/features/settings/SettingsForm";
import { t } from "@/i18n";
import { localPhone } from "@/lib/phone";

export default async function SettingsPage() {
  const number = await getAdminWhatsapp(await requireAdmin());
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">{t.admin.settings}</h1>
      <SettingsForm initialNumber={number ? localPhone(number) : ""} />
      <a href="/admin/backup" className="btn-outline" download>
        {t.admin.backup}
      </a>
    </div>
  );
}
