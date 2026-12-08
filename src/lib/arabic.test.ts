import { describe, expect, it } from "vitest";
import { normalizeArabic, searchPatterns } from "./arabic";

describe("normalizeArabic", () => {
  it("matches the database function", () => {
    expect(normalizeArabic("غَسّالة أُوتوماتيك قديمة")).toBe("غساله اوتوماتيك قديمه");
  });
  it("unifies letters, digits and spaces", () => {
    expect(normalizeArabic("  إسكندرية   مبنى آخر ١٢ iPhone ")).toBe("اسكندريه مبني اخر 12 iphone");
  });
  it("escapes wildcards", () => {
    expect(searchPatterns("100% _a")).toEqual(["%100\\%%", "%\\_a%"]);
  });
});
