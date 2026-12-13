import { z } from "zod";
import type { ErrorKey } from "@/i18n";
import { westernDigits } from "@/lib/arabic";
import { CITY_SLUGS } from "@/lib/cities";
import { normalizeMobile, normalizePhone } from "@/lib/phone";

const key = (value: ErrorKey) => value;
const text = (min: number, max: number, error: ErrorKey) =>
  z.string().trim().min(min, error).max(max, error);

/** Shared by the admin form (client) and the server action. */
export const productSchema = z.object({
  title: text(3, 120, "title"),
  description: text(3, 4000, "description"),
  price: z.string().transform((input, ctx) => {
    const value = westernDigits(input)
      .replace(/[,٬\s]/g, "")
      .replace("٫", ".");
    if (!value) return null;
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(value)) {
      ctx.addIssue({ code: "custom", message: key("price") });
      return z.NEVER;
    }
    return Number(value);
  }),
  isNegotiable: z.boolean(),
  condition: z.enum(["like_new", "good", "fair"]),
  city: z.enum(CITY_SLUGS, key("city")),
  area: text(2, 80, "area"),
  categoryId: z.uuid(key("category")),
  status: z.enum(["draft", "published", "sold"]),
  contactName: z
    .string()
    .trim()
    .max(80, key("contactName"))
    .transform((value) => value || null),
  contactPhone: z.string().transform((input, ctx) => {
    const value = normalizePhone(input);
    if (value) return value;
    ctx.addIssue({ code: "custom", message: key("phone") });
    return z.NEVER;
  }),
  contactWhatsapp: z.string().transform((input, ctx) => {
    if (!input.trim()) return null;
    const value = normalizeMobile(input);
    if (value) return value;
    ctx.addIssue({ code: "custom", message: key("mobile") });
    return z.NEVER;
  }),
});

export type ProductInput = z.input<typeof productSchema>;
