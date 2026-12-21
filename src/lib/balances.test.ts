import { describe, expect, it } from "vitest";
import { balances, settle, toBrlCents } from "./balances";

const ALL = ["luli", "mica", "moli", "juan", "benito", "fausti", "sofi", "eze", "cande", "tade", "asconita", "luan"];
const sum = (b: Record<string, number>) => Object.values(b).reduce((a, v) => a + v, 0);
const ex = (payer: string, split: string[], amount: number, deleted_at: string | null = null) => ({ payer, split, amount_brl_cents: amount, deleted_at });

describe("balances (casos de la sección 10 del brief)", () => {
  it("1. R$ 120 pagados por Eze entre los 12: Eze +110 y cada uno −10", () => {
    const b = balances([ex("eze", ALL, 12000)], ALL);
    expect(b.eze).toBe(11000);
    for (const id of ALL.filter((x) => x !== "eze")) expect(b[id]).toBe(-1000);
  });

  it("2. R$ 100 entre 3 no pierde centavos: 33,34 + 33,33 + 33,33", () => {
    const b = balances([ex("eze", ["eze", "luli", "juan"], 10000)], ALL);
    const shares = [b.eze - 10000, b.luli, b.juan].map((v) => -v).sort((a, c) => c - a);
    expect(shares).toEqual([3334, 3333, 3333]);
    expect(sum(b)).toBe(0);
  });

  it("3. quien paga puede no estar entre los que dividen", () => {
    const b = balances([ex("eze", ["luli", "mica"], 5000)], ALL);
    expect(b).toMatchObject({ eze: 5000, luli: -2500, mica: -2500 });
  });

  it("4. un gasto en pesos conserva su cotización aunque cambie la general", () => {
    // La cotización se copia al gasto al crearlo; recalcular con la nueva
    // le cambiaría la deuda a alguien que ya pagó.
    const before = toBrlCents(6000000, "ARS", 306.78);
    expect(before).toBe(19558);
    const b = balances([ex("cande", ["cande", "tade"], before)], ALL);
    expect(b.cande).toBe(9779);
    expect(toBrlCents(6000000, "ARS", 320)).not.toBe(before);
  });

  it("5. marcar «Pagado» deja a las dos personas en cero", () => {
    const g = [ex("eze", ["eze", "juan"], 10000)];
    const t = settle(balances(g, ALL));
    expect(t).toEqual([{ from: "juan", to: "eze", amount: 5000 }]);
    const after = balances([...g, ex("juan", ["eze"], 5000)], ALL);
    expect(after.eze).toBe(0);
    expect(after.juan).toBe(0);
  });

  it("6. un gasto borrado no cuenta y la suma siempre da 0", () => {
    const b = balances([ex("eze", ALL, 12000, "2027-01-05T10:00:00Z"), ex("luli", ALL, 777), ex("tade", ["mica", "luan", "sofi"], 1001)], ALL);
    expect(b.eze).toBe(-65);
    expect(sum(b)).toBe(0);
  });

  it("dividir con nombres repetidos no cobra dos veces", () => {
    const b = balances([ex("eze", ["luli", "luli"], 1000)], ALL);
    expect(b.luli).toBe(-1000);
  });
});

describe("settle", () => {
  it("con 12 personas da como máximo 11 transferencias y salda todo", () => {
    const g = [ex("eze", ALL, 123457), ex("luli", ALL.slice(0, 7), 55501), ex("cande", ALL.slice(5), 9999), ex("juan", ["eze"], 3000)];
    const b = balances(g, ALL);
    const t = settle(b);
    expect(t.length).toBeLessThanOrEqual(11);
    const net = { ...b };
    for (const x of t) { net[x.from] += x.amount; net[x.to] -= x.amount; }
    expect(Object.values(net).every((v) => v === 0)).toBe(true);
  });

  it("sin deudas no propone nada", () => {
    expect(settle(balances([], ALL))).toEqual([]);
  });
});

describe("toBrlCents", () => {
  it("un gasto en pesos sin cotización no se puede guardar", () => {
    expect(() => toBrlCents(1000, "ARS", null)).toThrow();
  });
});
