// Must stay in sync with public.normalize_arabic() in the database migrations.
const DIACRITICS = /[ً-ٰٟـ]/g;

const LETTERS: Record<string, string> = {
  أ: "ا", // أ
  إ: "ا", // إ
  آ: "ا", // آ
  ٱ: "ا", // ٱ
  ى: "ي", // ى
  ة: "ه", // ة
};

export function westernDigits(value: string): string {
  return value.replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 0xf));
}

export function normalizeArabic(value: string): string {
  return westernDigits(value.toLowerCase().replace(DIACRITICS, ""))
    .replace(/[أإآٱىة]/g, (c) => LETTERS[c])
    .replace(/\s+/g, " ")
    .trim();
}

/** Turns user input into safe ILIKE patterns, one per word. */
export function searchPatterns(query: string): string[] {
  return normalizeArabic(query.slice(0, 80))
    .split(" ")
    .filter(Boolean)
    .slice(0, 5)
    .map((word) => `%${word.replace(/[\\%_]/g, "\\$&")}%`);
}
