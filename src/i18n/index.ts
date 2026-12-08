// Arabic is the only language in version 1. To add another one, create a file that
// satisfies `Dictionary` and choose it here.
import { ar } from "./ar";

export const locale = { lang: "ar", dir: "rtl" } as const;
export const t = ar;
export type { Dictionary, ErrorKey } from "./ar";
