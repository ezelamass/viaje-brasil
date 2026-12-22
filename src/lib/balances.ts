// Las cuentas del viaje, como en Tricount. Todo en enteros.
// Es la única cuenta de la app que, si sale mal, no se nota en el momento
// sino al final del viaje, cuando alguien transfiere de más.
//
//   le toca  = su parte de cada gasto en el que entra (− sus premios + su parte de los premios de los demás)
//   saldo    = lo que pagó − lo que le toca
//
// En pesos, cada gasto entra con la cotización del momento en que se cargó: el saldo no se mueve con el dólar.
//
// La misma cuenta está en la base (viaje.saldos_ars, db/viaje-cierre.sql), que es la que vale al cerrar.

export type ExpenseLike = {
  kind?: "expense" | "transfer";
  payer: string;
  split: string[];
  amount_brl_cents: number;
  /** Con «pesos», el monto original vale tal cual. Sin esto, es un gasto en reales. */
  currency?: "BRL" | "ARS";
  amount_cents?: number;
  /** Cotización del momento en que se cargó: con esa se pasa a pesos, no con la de hoy. */
  ars_per_brl?: number | null;
  deleted_at?: string | null;
};
export type PremioLike = { member: string; amount_brl_cents?: number | null; ars_per_brl?: number | null; deleted_at?: string | null };
export type Fila = {
  /** Lo que puso de su bolsillo. */
  pago: number;
  /** Lo que gastó de verdad: su parte, con los premios ya descontados. */
  toca: number;
  /** pago − toca, más lo que se hayan devuelto durante el viaje. Positivo: le deben. */
  saldo: number;
};
export type Cuentas = { total: number; filas: Record<string, Fila>; /** Saldo en pesos sin redondear (ver enPesos). null si hay algo sin cotización. */ exacto: Record<string, bigint> | null };

// 27720 es divisible por todos los números del 1 al 12: en esta unidad ninguna división tiene
// resto, así que se redondea una sola vez, al final, y no un poco en cada gasto.
const U = 27720n;
// Las cotizaciones van con 4 decimales, como en la base.
const cot4 = (r: number) => BigInt(Math.round(r * 10_000));

export function cuentas(expenses: readonly ExpenseLike[], premios: readonly PremioLike[], ids: readonly string[], respaldo: number | null = null): Cuentas {
  const cero = () => Object.fromEntries(ids.map((id) => [id, 0n])) as Record<string, bigint>;
  const pago = cero();
  const neto = cero(); // pagó − le toca
  const devuelto = cero();
  const enArs = cero(); // el saldo, en pesos: cada gasto a su cotización
  let falta = false;
  const cot = (r: number | null | undefined) => {
    const v = r ?? respaldo;
    if (!v) falta = true;
    return cot4(v || 0);
  };
  const mas = (r: Record<string, bigint>, id: string, v: bigint) => (r[id] = (r[id] ?? 0n) + v);
  let total = 0;
  for (const e of expenses) {
    if (e.deleted_at) continue;
    const entre = [...new Set(e.split)];
    if (!entre.length) continue;
    const u = BigInt(Number(e.amount_brl_cents)) * U;
    const a = e.kind === "transfer" ? devuelto : neto;
    mas(a, e.payer, u);
    const p = U * (e.currency === "ARS" ? BigInt(e.amount_cents!) * 10_000n : BigInt(Number(e.amount_brl_cents)) * cot(e.ars_per_brl));
    mas(enArs, e.payer, p);
    for (const id of entre) {
      mas(a, id, -u / BigInt(entre.length));
      mas(enArs, id, -p / BigInt(entre.length));
    }
    if (e.kind !== "transfer") {
      mas(pago, e.payer, u);
      total += Number(e.amount_brl_cents);
    }
  }
  // Un premio lo cubren todos los demás en partes iguales.
  for (const p of premios) {
    if (p.deleted_at || !p.amount_brl_cents) continue;
    const u = BigInt(Number(p.amount_brl_cents)) * U;
    mas(neto, p.member, u);
    const a = u * cot(p.ars_per_brl);
    mas(enArs, p.member, a);
    for (const id of ids) {
      if (id === p.member) continue;
      mas(neto, id, -u / BigInt(ids.length - 1));
      mas(enArs, id, -a / BigInt(ids.length - 1));
    }
  }
  const n = redondear(neto, U);
  const filas: Record<string, Fila> = {};
  for (const id of Object.keys(neto)) {
    const p = Number((pago[id] ?? 0n) / U);
    filas[id] = { pago: p, toca: p - n[id], saldo: n[id] + Number((devuelto[id] ?? 0n) / U) };
  }
  return { total, filas, exacto: falta ? null : enArs };
}

/** Redondea sin que la suma deje de dar 0: lo que sobra va a los que más cerca estaban del entero siguiente. */
export function redondear(v: Record<string, bigint>, den: bigint): Record<string, number> {
  const r = Object.entries(v).map(([id, num]) => {
    const resto = ((num % den) + den) % den;
    return { id, piso: (num - resto) / den, resto };
  });
  let faltan = r.reduce((a, x) => a + x.resto, 0n) / den;
  r.sort((a, b) => (a.resto === b.resto ? (a.id < b.id ? -1 : 1) : a.resto > b.resto ? -1 : 1));
  return Object.fromEntries(r.map((x) => [x.id, Number(x.piso) + (faltan-- > 0n ? 1 : 0)]));
}

/** Saldos en pesos enteros, descontando los pagos ya hechos. */
export function enPesos(exacto: Record<string, bigint>, hechos: readonly { de: string; para: string; ars: number }[] = []): Record<string, number> {
  const b = redondear(exacto, U * 1_000_000n);
  for (const p of hechos) {
    b[p.de] += p.ars;
    b[p.para] -= p.ars;
  }
  return b;
}

export type Transfer = { from: string; to: string; amount: number };

/** Quién le pasa a quién: el que más debe, al que más le deben. Como máximo una transferencia menos que personas. */
export function settle(b: Record<string, number>): Transfer[] {
  const debt = Object.entries(b).filter(([, v]) => v < 0).map(([id, v]) => [id, -v] as [string, number]);
  const cred = Object.entries(b).filter(([, v]) => v > 0).map(([id, v]) => [id, v] as [string, number]);
  const out: Transfer[] = [];
  while (debt.length && cred.length) {
    debt.sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));
    cred.sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));
    const amount = Math.min(debt[0][1], cred[0][1]);
    out.push({ from: debt[0][0], to: cred[0][0], amount });
    debt[0][1] -= amount;
    cred[0][1] -= amount;
    if (!debt[0][1]) debt.shift();
    if (!cred[0][1]) cred.shift();
  }
  return out;
}

/** Lo que le toca a alguien de un gasto. 0 si no entra. */
export function parte(e: Pick<ExpenseLike, "split" | "amount_brl_cents">, id: string | null): number {
  const n = new Set(e.split).size;
  return id && e.split.includes(id) ? Math.round(e.amount_brl_cents / n) : 0;
}

/** Monto en reales de un gasto en pesos, con la cotización que tenía al crearse. Igual que la columna generada en la base. */
export function toBrlCents(amountCents: number, currency: "BRL" | "ARS", arsPerBrl: number | null): number {
  if (currency === "BRL") return amountCents;
  if (!arsPerBrl || arsPerBrl <= 0) throw new Error("Falta la cotización");
  return Math.round(amountCents / arsPerBrl);
}
