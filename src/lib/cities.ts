// Damietta Governorate's cities, largest first. Must stay in sync with the `public.city`
// domain in supabase/migrations/20261213000002_cities.sql. Slugs match Dubizzle's location
// slugs, so imported listings map directly.
export const CITIES = [
  { slug: "new-damietta", name: "دمياط الجديدة" },
  { slug: "damietta-city", name: "مدينة دمياط" },
  { slug: "ras-al-bar", name: "رأس البر" },
  { slug: "kafr-saad", name: "كفر سعد" },
  { slug: "fareskour", name: "فارسكور" },
  { slug: "kafr-al-bateekh", name: "كفر البطيخ" },
  { slug: "zarqa", name: "الزرقا" },
  { slug: "ezbet-al-burj", name: "عزبة البرج" },
  { slug: "saro", name: "السرو" },
  { slug: "mit-abughalb", name: "ميت أبوغالب" },
  { slug: "markaz-el-rodah", name: "مركز الروضة" },
] as const;

export type City = (typeof CITIES)[number]["slug"];

export const CITY_SLUGS = CITIES.map((city) => city.slug) as [City, ...City[]];

export const findCity = (slug: string | null | undefined) =>
  CITIES.find((city) => city.slug === slug) ?? null;

/** "City - area" for display, without repeating the city when the area already starts with it. */
export function placeLabel(city: string | null, area: string) {
  const name = findCity(city)?.name;
  return name && !area.startsWith(name) ? `${name} - ${area}` : area;
}
