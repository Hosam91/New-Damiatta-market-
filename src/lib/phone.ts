import { westernDigits } from "./arabic";

const MOBILE = /^\+201[0125]\d{8}$/;
const LANDLINE = /^\+20[2-9]\d{7,8}$/;

function toInternational(input: string): string {
  const digits = westernDigits(input).replace(/[\s\-().‎‏]/g, "");
  if (digits.startsWith("+")) return digits;
  if (digits.startsWith("00")) return `+${digits.slice(2)}`;
  if (digits.startsWith("20") && digits.length >= 11) return `+${digits}`;
  if (digits.startsWith("0")) return `+20${digits.slice(1)}`;
  return digits;
}

/** Returns +20… for a valid Egyptian mobile number, otherwise null. */
export function normalizeMobile(input: string): string | null {
  const value = toInternational(input);
  return MOBILE.test(value) ? value : null;
}

/** Accepts mobile and landline numbers. */
export function normalizePhone(input: string): string | null {
  const value = toInternational(input);
  return MOBILE.test(value) || LANDLINE.test(value) ? value : null;
}

/** +201012345678 -> 01012345678, as Egyptians read it. */
export function localPhone(value: string): string {
  return value.replace(/^\+20/, "0");
}
