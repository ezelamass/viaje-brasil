import { describe, expect, it } from "vitest";
import { ars, brl, centsToInput, parseAmount } from "./money";

describe("parseAmount", () => {
  it.each([
    ["84,50", 8450], ["84,5", 8450], ["1.234,56", 123456], ["60.000", 6000000], ["12.5", 1250], ["12.50", 1250],
    ["100", 10000], ["R$ 10", 1000], ["$ 60.000", 6000000], ["1.234.567", 123456700],
  ])("%s → %i", (raw, cents) => expect(parseAmount(raw)).toBe(cents));

  it.each(["", "0", "abc", "12,345", "-5", "1,2,3"])("rechaza %s", (raw) => expect(parseAmount(raw)).toBeNull());
});

describe("formato", () => {
  it("reales con dos decimales y pesos sin decimales", () => {
    expect(brl(8450).replace(/\u00a0/g, " ")).toBe("R$ 84,50");
    expect(ars(2592400)).toBe("$ 25.924");
  });
  it("al editar, el monto vuelve a escribirse igual que se cargó", () => {
    expect(centsToInput(8450)).toBe("84,50");
    expect(centsToInput(6000000)).toBe("60.000");
    expect(parseAmount(centsToInput(123456))).toBe(123456);
  });
});
