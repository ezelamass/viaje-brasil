import { describe, expect, it } from "vitest";
import { doneBy, pairOf, RETOS, schedule, type RetoRow } from "./retos";
import { MEMBER_IDS, teamOf } from "../data/roster";
import { range } from "./days";

const DAYS = range("2027-01-03", "2027-01-10");

describe("desafío del día", () => {
  const plan = schedule(DAYS, MEMBER_IDS, teamOf);

  it("es igual en todos los celulares: la fecha alcanza para calcularlo", () => {
    expect(schedule(DAYS, MEMBER_IDS, teamOf)).toEqual(plan);
  });

  it("cada día los 12 quedan en 6 duplas, con desafíos distintos", () => {
    for (const d of DAYS) {
      const pairs = plan.get(d)!;
      expect(pairs).toHaveLength(6);
      expect(new Set(pairs.flatMap((p) => [p.a, p.b])).size).toBe(12);
      expect(new Set(pairs.map((p) => p.reto.slug)).size).toBe(6);
    }
  });

  // La idea es mezclar al grupo: una dupla del mismo equipo es una foto que ya iban a sacar.
  it("las duplas cruzan equipos", () => {
    for (const d of DAYS) for (const p of plan.get(d)!) expect(teamOf(p.a)).not.toBe(teamOf(p.b));
  });

  it("nadie repite desafío en el viaje", () => {
    for (const m of MEMBER_IDS) {
      const mine = DAYS.map((d) => pairOf(plan.get(d), m)!.reto.slug);
      expect(new Set(mine).size).toBe(DAYS.length);
    }
    expect(RETOS.length).toBeGreaterThanOrEqual(DAYS.length * 2);
  });

  it("una foto de cualquiera de los dos cumple para la dupla", () => {
    const row: RetoRow = { id: "1", day: DAYS[0], member: "juan", partner: "eze", slug: "x", thumb: "", created_at: "", deleted_at: null };
    expect(doneBy([row], DAYS[0], "eze", "juan")).toBe(row);
    expect(doneBy([{ ...row, deleted_at: "2027-01-03" }], DAYS[0], "eze", "juan")).toBeUndefined();
    expect(doneBy([row], DAYS[1], "eze", "juan")).toBeUndefined();
  });
});
