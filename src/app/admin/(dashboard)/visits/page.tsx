import Link from "next/link";
import { requireAdmin } from "@/features/auth/guard";
import { getVisitStats, STATS_DAYS } from "@/features/visits/queries";
import { t } from "@/i18n";

const number = new Intl.NumberFormat("ar-EG");
const shortDate = new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "short" });
const longDate = new Intl.DateTimeFormat("ar-EG", {
  weekday: "long",
  day: "numeric",
  month: "long",
});
// visit_stats returns plain dates (Cairo days); read them as noon UTC so no timezone shifts the day.
const asDate = (day: string) => new Date(`${day}T12:00:00Z`);

export default async function VisitsPage() {
  const supabase = await requireAdmin();
  const stats = await getVisitStats(supabase);
  const max = Math.max(1, ...stats.days.map((day) => day.visitors));
  const first = stats.days[0];
  const last = stats.days.at(-1);

  const tiles = [
    [t.visits.today, stats.today],
    [t.visits.week, stats.week],
    [t.visits.month, stats.month],
    [t.visits.monthViews, stats.monthViews],
  ] as const;

  return (
    <>
      <h1 className="mb-1 text-xl font-extrabold">{t.visits.title}</h1>
      <p className="text-muted mb-4 text-sm">{t.visits.note}</p>

      <ul className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map(([label, value]) => (
          <li key={label} className="card p-4">
            <p className="text-muted text-sm">{label}</p>
            <p className="text-2xl font-extrabold">{number.format(value)}</p>
          </li>
        ))}
      </ul>

      <section className="card mb-6 p-4" aria-labelledby="daily-chart">
        <h2 id="daily-chart" className="mb-4 font-bold">
          {t.visits.daily}
        </h2>
        <div className="flex gap-3">
          {/* Value axis: the top of the plot and zero. */}
          <div className="text-muted flex h-40 flex-col justify-between text-xs" aria-hidden>
            <span>{number.format(max)}</span>
            <span>{number.format(0)}</span>
          </div>
          {/* Oldest day on the left, like a timeline, even in the right-to-left page. */}
          <ol className="border-border flex h-40 flex-1 items-end gap-0.5 border-b" dir="ltr">
            {stats.days.map((day) => {
              const date = longDate.format(asDate(day.day));
              const counts = `${number.format(day.visitors)} ${t.visits.visitorsUnit} · ${number.format(day.views)} ${t.visits.viewsUnit}`;
              return (
                <li
                  key={day.day}
                  className="group relative flex h-full flex-1 items-end"
                  aria-label={`${date}: ${counts}`}
                  tabIndex={0}
                >
                  {day.visitors > 0 && (
                    <span
                      className="bg-primary group-hover:bg-primary-hover group-focus:bg-primary-hover block w-full rounded-t-[4px]"
                      style={{ height: `${(day.visitors / max) * 100}%` }}
                    />
                  )}
                  <span
                    role="tooltip"
                    dir="rtl"
                    className="bg-text text-surface pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 rounded-lg px-3 py-2 text-xs whitespace-nowrap group-hover:block group-focus:block"
                  >
                    <strong className="block">{date}</strong>
                    {counts}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
        {first && last && (
          <div className="text-muted ms-8 mt-1 flex justify-between text-xs" dir="ltr">
            <span>{shortDate.format(asDate(first.day))}</span>
            <span>{shortDate.format(asDate(last.day))}</span>
          </div>
        )}

        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-bold">{t.visits.table}</summary>
          <table className="mt-2 w-full text-sm">
            <thead className="text-muted">
              <tr>
                <th className="py-1 text-start font-normal">{t.visits.day}</th>
                <th className="py-1 text-start font-normal">{t.visits.visitorsUnit}</th>
                <th className="py-1 text-start font-normal">{t.visits.viewsUnit}</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {[...stats.days].reverse().map((day) => (
                <tr key={day.day}>
                  <td className="py-1">{longDate.format(asDate(day.day))}</td>
                  <td className="py-1">{number.format(day.visitors)}</td>
                  <td className="py-1">{number.format(day.views)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <section className="card p-4">
        <h2 className="mb-3 font-bold">{t.visits.topProducts}</h2>
        {stats.topProducts.length === 0 ? (
          <p className="text-muted text-sm">{t.visits.noViews}</p>
        ) : (
          <ol className="divide-border divide-y text-sm">
            {stats.topProducts.map((product) => (
              <li key={product.product_id} className="flex justify-between gap-4 py-2">
                <Link href={`/products/${product.product_id}`} className="hover:underline">
                  {product.title}
                </Link>
                <span className="text-muted shrink-0">
                  {number.format(product.views)} {t.visits.viewsUnit}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
      <p className="text-muted mt-3 text-xs">
        {t.visits.period.replace("{days}", number.format(STATS_DAYS))}
      </p>
    </>
  );
}
