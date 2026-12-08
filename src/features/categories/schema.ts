import { z } from "zod";
import type { ErrorKey } from "@/i18n";

const key = (value: ErrorKey) => value;

export const categorySchema = z.object({
  name: z.string().trim().min(2, key("categoryName")).max(60, key("categoryName")),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(60, key("slug"))
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, key("slug")),
  description: z
    .string()
    .trim()
    .max(300, key("categoryDescription"))
    .transform((value) => value || null),
});
