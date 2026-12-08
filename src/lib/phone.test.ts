import { describe, expect, it } from "vitest";
import { normalizeMobile, normalizePhone } from "./phone";

describe("Egyptian phone numbers", () => {
  it.each(["01012345678", "٠١٠١٢٣٤٥٦٧٨", "+20 101 234 5678", "00201012345678", "201012345678"])(
    "normalizes %s",
    (input) => {
      expect(normalizeMobile(input)).toBe("+201012345678");
    },
  );
  it("accepts a Damietta landline only as a phone", () => {
    expect(normalizePhone("057 240 0000")).toBe("+20572400000");
    expect(normalizeMobile("0572400000")).toBeNull();
  });
  it.each(["", "123", "01312345678", "010123456", "abc01012345678"])("rejects %s", (input) => {
    expect(normalizePhone(input)).toBeNull();
  });
});
