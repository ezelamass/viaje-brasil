import { describe, expect, it } from "vitest";
import { balances, settle } from "./balances";
import { descontables, descuento, disponibles, gratis, ideas, usadoEn, type Premio } from "./premios";

const p = (id: string, member: string): Premio => ({ id, member, title: "Uber gratis", created_by: "a", created_at: "", deleted_at: null });
const g = (o: object) => ({ id: "g1", kind: "expense" as const, title: "Súper", amount_brl_cents: 12000, payer: "a", split: ["a", "b", "c", "d"], spent_on: "2027-01-04", deleted_at: null, premios: [] as string[], ...o });

describe("premios", () => {
  // Lo importante: lo que no pone el ganador lo ponen los demás, y la cuenta sigue cerrando en cero.
  it("el ganador no debe nada y el resto cubre su parte", () => {
    const e = g({ split: ["a", "b", "c"], premios: ["p1"] });
    const b = balances([e], ["a", "b", "c", "d"]);
    expect(b).toEqual({ a: 8000, b: -4000, c: -4000, d: 0 });
    expect(Object.values(b).reduce((x, y) => x + y, 0)).toBe(0);
  });
  it("si pagó el ganador, recupera todo", () => {
    const b = balances([g({ payer: "d", split: ["a", "b", "c"], premios: ["p1"] })], ["a", "b", "c", "d"]);
    expect(b.d).toBe(12000);
    expect(settle(b).every((t) => t.to === "d")).toBe(true);
  });
  it("cuánto ahorra y cuánto le suma a cada uno", () => {
    expect(descuento(g({}))).toEqual({ ahorra: 3000, suma: 1000 });
    expect(descuento(g({ split: ["a"] }))).toEqual({ ahorra: 0, suma: 0 });
  });
  it("un premio se usa una sola vez, y borrar el gasto lo devuelve", () => {
    const usado = g({ premios: ["p1"] });
    expect(usadoEn("p1", [usado])?.id).toBe("g1");
    expect(disponibles([p("p1", "d"), p("p2", "b")], [usado], "otro").map((x) => x.id)).toEqual(["p2"]);
    expect(disponibles([p("p1", "d")], [usado], "g1")).toHaveLength(1);
    expect(disponibles([p("p1", "d")], [{ ...usado, deleted_at: "x" }], "otro")).toHaveLength(1);
  });
  it("solo se descuenta de gastos compartidos en los que pone", () => {
    const l = [g({}), g({ id: "solo", split: ["d"] }), g({ id: "ajeno", split: ["a", "b"] }), g({ id: "pago", kind: "transfer", split: ["d"] })];
    expect(descontables(l, "d").map((x) => x.id)).toEqual(["g1"]);
  });
  it("aguanta gastos guardados en el celular antes de que existieran los premios", () => {
    const viejo = g({ premios: undefined });
    expect(usadoEn("p1", [viejo])).toBeUndefined();
    expect(gratis(undefined, [])).toEqual([]);
  });
  it("las ideas dicen cuánto valen según lo ya gastado", () => {
    const l = [g({}), g({ id: "u1", title: "UBER al centro", amount_brl_cents: 4000 }), g({ id: "u2", title: "Uber vuelta", amount_brl_cents: 6000 })];
    expect(ideas(l).find((i) => i.title === "Uber gratis")?.vale).toBe(1250);
    expect(ideas(l).find((i) => i.title === "Caipi gratis")?.vale).toBeNull();
    expect(ideas(l, true)[0]).toEqual({ title: "Su parte de «Súper»", vale: 3000 });
    expect(ideas([], true).every((i) => i.title.length <= 60)).toBe(true);
  });
});
