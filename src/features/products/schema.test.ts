import { describe, expect, it } from "vitest";
import { productSchema, type ProductInput } from "./schema";

const valid: ProductInput = {
  title: "غسالة",
  description: "حالة جيدة",
  price: "١٬٥٠٠",
  isNegotiable: true,
  condition: "good",
  city: "new-damietta",
  area: "الحي الأول",
  categoryId: "3f1c2b9a-8d4e-4c7a-9b1f-2a6d5e8c4f10",
  status: "draft",
  contactName: " ",
  contactPhone: "01012345678",
  contactWhatsapp: "",
};

describe("productSchema", () => {
  it("cleans valid input", () => {
    expect(productSchema.parse(valid)).toMatchObject({
      price: 1500,
      contactName: null,
      contactPhone: "+201012345678",
      contactWhatsapp: null,
    });
  });
  it("requires a city from the list", () => {
    expect(productSchema.safeParse({ ...valid, city: "" }).success).toBe(false);
    expect(productSchema.safeParse({ ...valid, city: "cairo" as never }).success).toBe(false);
  });
  it("allows an empty price", () => {
    expect(productSchema.parse({ ...valid, price: "" }).price).toBeNull();
  });
  it.each([
    [{ price: "-5" }, "price"],
    [{ title: "a" }, "title"],
    [{ categoryId: "" }, "category"],
    [{ contactPhone: "12" }, "phone"],
    [{ contactWhatsapp: "0572400000" }, "mobile"],
  ])("rejects %o", (change, error) => {
    const result = productSchema.safeParse({ ...valid, ...change });
    expect(result.error?.issues[0].message).toBe(error);
  });
});
