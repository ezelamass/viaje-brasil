import { describe, expect, it } from "vitest";
import { ideas, partesDe } from "./premios";

const g = (o: object) => ({ id: "g1", kind: "expense" as const, title: "Súper", amount_brl_cents: 12000, payer: "a", split: ["a", "b", "c", "d"], spent_on: "2027-01-04", deleted_at: null, ...o });

describe("premios", () => {
  it("solo ofrece su parte de gastos compartidos en los que entra", () => {
    const l = [g({}), g({ id: "solo", split: ["d"] }), g({ id: "ajeno", split: ["a", "b"] }), g({ id: "pago", kind: "transfer", split: ["d"] }), g({ id: "borrado", deleted_at: "x" })];
    expect(partesDe(l, "d").map((x) => [x.gasto.id, x.vale])).toEqual([["g1", 3000]]);
  });
  it("las ideas dicen cuánto valen según lo ya gastado", () => {
    const l = [g({}), g({ id: "u1", title: "UBER al centro", amount_brl_cents: 4000 }), g({ id: "u2", title: "Uber vuelta", amount_brl_cents: 6000 })];
    expect(ideas(l).find((i) => i.title === "Uber gratis")?.vale).toBe(1250);
    expect(ideas(l).find((i) => i.title === "Caipi gratis")?.vale).toBeNull();
    expect(ideas(l, true)[0]).toEqual({ title: "Su parte de «Súper»", vale: 3000 });
    expect(ideas([], true).every((i) => i.title.length <= 60)).toBe(true);
  });
});
