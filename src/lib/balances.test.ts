import { describe, expect, it } from "vitest";
import { cuentas, enPesos, parte, redondear, settle, toBrlCents, type ExpenseLike, type PremioLike } from "./balances";

const ALL = ["luli", "mica", "moli", "juan", "benito", "fausti", "sofi", "eze", "cande", "tade", "asconita", "luan"];
const sum = (b: Record<string, number>) => Object.values(b).reduce((a, v) => a + v, 0);
const ex = (payer: string, split: string[], amount: number, deleted_at: string | null = null): ExpenseLike => ({ payer, split, amount_brl_cents: amount, ars_per_brl: 300, deleted_at });
const saldos = (g: ExpenseLike[], p: PremioLike[] = []) => Object.fromEntries(Object.entries(cuentas(g, p, ALL).filas).map(([id, f]) => [id, f.saldo]));

describe("saldos (casos de la sección 10 del brief)", () => {
  it("1. R$ 120 pagados por Eze entre los 12: Eze +110 y cada uno −10", () => {
    const b = saldos([ex("eze", ALL, 12000)]);
    expect(b.eze).toBe(11000);
    for (const id of ALL.filter((x) => x !== "eze")) expect(b[id]).toBe(-1000);
  });

  it("2. R$ 100 entre 3 no pierde centavos: 33,34 + 33,33 + 33,33", () => {
    const b = saldos([ex("eze", ["eze", "luli", "juan"], 10000)]);
    const shares = [b.eze - 10000, b.luli, b.juan].map((v) => -v).sort((a, c) => c - a);
    expect(shares).toEqual([3334, 3333, 3333]);
    expect(sum(b)).toBe(0);
  });

  it("3. quien paga puede no estar entre los que dividen", () => {
    expect(saldos([ex("eze", ["luli", "mica"], 5000)])).toMatchObject({ eze: 5000, luli: -2500, mica: -2500 });
  });

  it("4. un gasto en pesos conserva su cotización aunque cambie la general", () => {
    // La cotización se copia al gasto al crearlo; recalcular con la nueva
    // le cambiaría la deuda a alguien que ya pagó.
    const before = toBrlCents(6000000, "ARS", 306.78);
    expect(before).toBe(19558);
    expect(saldos([ex("cande", ["cande", "tade"], before)]).cande).toBe(9779);
    expect(toBrlCents(6000000, "ARS", 320)).not.toBe(before);
  });

  it("5. una devolución durante el viaje salda, pero no cuenta como gasto", () => {
    const c = cuentas([ex("eze", ["eze", "juan"], 10000), { ...ex("juan", ["eze"], 5000), kind: "transfer" }], [], ALL);
    expect(c.filas.eze).toEqual({ pago: 10000, toca: 5000, saldo: 0 });
    expect(c.filas.juan).toEqual({ pago: 0, toca: 5000, saldo: 0 });
    expect(c.total).toBe(10000);
  });

  it("6. un gasto borrado no cuenta y la suma siempre da 0", () => {
    const b = saldos([ex("eze", ALL, 12000, "2027-01-05T10:00:00Z"), ex("luli", ALL, 777), ex("tade", ["mica", "luan", "sofi"], 1001)]);
    expect(b.eze).toBe(-65);
    expect(sum(b)).toBe(0);
  });

  it("dividir con nombres repetidos no cobra dos veces", () => {
    expect(saldos([ex("eze", ["luli", "luli"], 1000)]).luli).toBe(-1000);
  });
});

describe("lo que pagó cada uno contra lo que le toca", () => {
  it("lo que otro pagó también es gasto tuyo, y lo que no compartís no", () => {
    // Eze paga el súper para todos; Mica paga un Uber para tres, sin Eze.
    const c = cuentas([ex("eze", ALL, 120000), ex("mica", ["mica", "luli", "juan"], 6000)], [], ALL);
    expect(c.total).toBe(126000);
    expect(c.filas.eze).toEqual({ pago: 120000, toca: 10000, saldo: 110000 });
    expect(c.filas.mica).toEqual({ pago: 6000, toca: 12000, saldo: -6000 });
    expect(c.filas.luli).toEqual({ pago: 0, toca: 12000, saldo: -12000 });
    expect(c.filas.tade).toEqual({ pago: 0, toca: 10000, saldo: -10000 });
  });

  it("muchos gastos chicos no le cargan centavos de más a nadie", () => {
    // R$ 0,10 entre 3, trescientas veces: a cada uno le tocan justo R$ 10.
    const c = cuentas(Array.from({ length: 300 }, () => ex("eze", ["luli", "mica", "juan"], 10)), [], ALL);
    expect([c.filas.luli.toca, c.filas.mica.toca, c.filas.juan.toca]).toEqual([1000, 1000, 1000]);
  });

  it("un gasto que entra a la vez en la parte de alguien se muestra redondeado", () => {
    expect(parte(ex("eze", ["luli", "mica", "juan"], 10000), "luli")).toBe(3333);
    expect(parte(ex("eze", ["luli"], 10000), "eze")).toBe(0);
    expect(parte(ex("eze", ["luli"], 10000), null)).toBe(0);
  });
});

describe("premios al cierre", () => {
  it("el ganador se ahorra el premio y los otros 11 lo cubren en partes iguales", () => {
    const g = [ex("mica", ALL, 120000)];
    const c = cuentas(g, [{ member: "eze", amount_brl_cents: 1100 }], ALL);
    expect(c.filas.eze.toca).toBe(10000 - 1100);
    expect(c.filas.luli.toca).toBe(10000 + 100);
    expect(c.total).toBe(120000); // el viaje no sale ni más ni menos
    expect(sum(Object.fromEntries(Object.entries(c.filas).map(([k, f]) => [k, f.toca])))).toBe(120000);
  });
  it("sin valor o borrado no descuenta nada", () => {
    const g = [ex("mica", ALL, 120000)];
    expect(cuentas(g, [{ member: "eze", amount_brl_cents: null }, { member: "eze", amount_brl_cents: 5000, deleted_at: "x" }], ALL).filas).toEqual(cuentas(g, [], ALL).filas);
  });
  it("si dos se ganan lo mismo, entre ellos quedan a mano", () => {
    const c = cuentas([], [{ member: "eze", amount_brl_cents: 1100 }, { member: "luli", amount_brl_cents: 1100 }], ALL);
    expect(c.filas.eze.saldo).toBe(1000);
    expect(c.filas.luli.saldo).toBe(1000);
    expect(c.filas.juan.saldo).toBe(-200);
  });
});

describe("pesos", () => {
  it("cada gasto va con la cotización del día que se cargó, aunque después cambie", () => {
    const g = [{ ...ex("eze", ["eze", "juan"], 10000), ars_per_brl: 300 }, { ...ex("eze", ["eze", "juan"], 10000), ars_per_brl: 330 }];
    expect(enPesos(cuentas(g, [], ALL, 999).exacto!)).toMatchObject({ eze: 31500, juan: -31500 }); // 50 × 300 + 50 × 330
  });
  it("lo que se pagó en pesos se devuelve en esos mismos pesos, sin pasar por el real", () => {
    const g = { ...ex("eze", ["eze", "juan"], toBrlCents(6000000, "ARS", 306.78)), currency: "ARS" as const, amount_cents: 6000000, ars_per_brl: 306.78 };
    expect(enPesos(cuentas([g], [], ALL).exacto!).juan).toBe(-30000);
  });
  it("el premio también queda con la cotización del día que se dio", () => {
    expect(enPesos(cuentas([], [{ member: "eze", amount_brl_cents: 1100, ars_per_brl: 310 }], ALL, 999).exacto!)).toMatchObject({ eze: 3410, luli: -310 });
  });
  it("sin cotización usa la de respaldo, y si no hay ninguna no inventa pesos", () => {
    const g = [{ ...ex("eze", ["juan"], 10000), ars_per_brl: null }];
    expect(enPesos(cuentas(g, [], ALL, 305).exacto!).juan).toBe(-30500);
    expect(cuentas(g, [], ALL).exacto).toBeNull();
  });
  it("redondea una sola vez y sigue sumando 0", () => {
    const p = enPesos(cuentas([{ ...ex("eze", ALL, 12000), ars_per_brl: 306.78 }], [], ALL).exacto!);
    expect(p.eze).toBe(33746); // R$ 110 × 306,78 = 33.745,80
    expect(p.luli).toBeGreaterThanOrEqual(-3068);
    expect(p.luli).toBeLessThanOrEqual(-3067);
    expect(sum(p)).toBe(0);
  });
  it("lo ya pagado se descuenta peso por peso", () => {
    const { exacto } = cuentas([ex("eze", ["eze", "juan"], 10000)], [], ALL);
    expect(enPesos(exacto!).juan).toBe(-15000);
    expect(enPesos(exacto!, [{ de: "juan", para: "eze", ars: 15000 }])).toMatchObject({ juan: 0, eze: 0 });
    // Si después de pagar aparece otro gasto, solo se debe la diferencia.
    const mas = cuentas([ex("eze", ["eze", "juan"], 10000), ex("eze", ["juan"], 1000)], [], ALL).exacto!;
    expect(settle(enPesos(mas, [{ de: "juan", para: "eze", ars: 15000 }]))).toEqual([{ from: "juan", to: "eze", amount: 3000 }]);
  });
  it("redondear reparte el sobrante sin cambiar la suma", () => {
    expect(redondear({ a: -10n, b: 5n, c: 5n }, 3n)).toEqual({ a: -3, b: 2, c: 1 });
  });
});

describe("settle", () => {
  it("sin deudas no propone nada", () => {
    expect(settle(saldos([]))).toEqual([]);
  });
});

// Mil viajes inventados, contra una cuenta escrita de otra forma (en decimales y persona por persona).
describe("viajes al azar", () => {
  let s = 2027;
  const rnd = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const ri = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const algunos = (n: number) => ALL.map((x) => [rnd(), x] as const).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]);
  const viaje = () => ({
    g: Array.from({ length: ri(0, 80) }, () => ex(algunos(1)[0], algunos(rnd() < 0.5 ? 12 : ri(1, 12)), ri(1, 90000), rnd() < 0.05 ? "x" : null)).map((e) => {
      const ars_per_brl = ri(200000, 450000) / 1000;
      if (rnd() > 0.15) return { ...e, ars_per_brl };
      const amount_cents = ri(100000, 30000000);
      return { ...e, ars_per_brl, currency: "ARS" as const, amount_cents, amount_brl_cents: toBrlCents(amount_cents, "ARS", ars_per_brl) };
    }),
    p: Array.from({ length: ri(0, 8) }, () => ({ member: algunos(1)[0], amount_brl_cents: ri(1, 9000), ars_per_brl: ri(200000, 450000) / 1000 })),
  });

  it("todo cierra en cero y nadie paga ni un centavo de más", () => {
    for (let i = 0; i < 1000; i++) {
      const { g, p } = viaje();
      const c = cuentas(g, p, ALL);
      const pesos = enPesos(c.exacto!);
      const vale = (x: ExpenseLike) => (x.currency === "ARS" ? x.amount_cents! / 100 : (x.amount_brl_cents * x.ars_per_brl!) / 100);
      for (const id of ALL) {
        const vivos = g.filter((x) => !x.deleted_at);
        const pago = vivos.filter((x) => x.payer === id).reduce((a, x) => a + x.amount_brl_cents, 0);
        const toca =
          vivos.reduce((a, x) => a + (x.split.includes(id) ? x.amount_brl_cents / x.split.length : 0), 0) +
          p.reduce((a, x) => a + (x.member === id ? -x.amount_brl_cents : x.amount_brl_cents / 11), 0);
        expect(c.filas[id].pago).toBe(pago);
        expect(Math.abs(c.filas[id].toca - toca)).toBeLessThan(1);
        expect(c.filas[id].saldo).toBe(c.filas[id].pago - c.filas[id].toca);
        const enArs =
          vivos.reduce((a, x) => a + (x.payer === id ? vale(x) : 0) - (x.split.includes(id) ? vale(x) / x.split.length : 0), 0) +
          p.reduce((a, x) => a + ((x.member === id ? 1 : -1 / 11) * x.amount_brl_cents * x.ars_per_brl) / 100, 0);
        expect(Math.abs(pesos[id] - enArs)).toBeLessThan(1.001);
      }
      expect(Object.values(c.filas).reduce((a, f) => a + f.toca, 0)).toBe(c.total);
      expect(Object.values(c.filas).reduce((a, f) => a + f.pago, 0)).toBe(c.total);
      expect(sum(pesos)).toBe(0);

      const t = settle(pesos);
      expect(t.length).toBeLessThanOrEqual(11);
      const net = { ...pesos };
      for (const x of t) {
        expect(x.amount).toBeGreaterThan(0);
        net[x.from] += x.amount;
        net[x.to] -= x.amount;
      }
      expect(Object.values(net).every((v) => v === 0)).toBe(true);
      // Nadie cobra y paga a la vez.
      expect(t.some((x) => t.some((y) => y.from === x.to))).toBe(false);
    }
  });

  it("no depende del orden en que se cargaron los gastos", () => {
    for (let i = 0; i < 100; i++) {
      const { g, p } = viaje();
      const a = settle(enPesos(cuentas(g, p, ALL).exacto!));
      const b = settle(enPesos(cuentas([...g].reverse(), [...p].reverse(), [...ALL].reverse()).exacto!));
      expect(b).toEqual(a);
    }
  });
});

describe("toBrlCents", () => {
  it("un gasto en pesos sin cotización no se puede guardar", () => {
    expect(() => toBrlCents(1000, "ARS", null)).toThrow();
  });
});
