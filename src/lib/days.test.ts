import { describe, expect, it } from "vitest";
import { currentBlock, long, range, short, todayISO, fechaHora } from "./days";

const DAYS = range("2027-01-03", "2027-01-10").map((day, i) => ({ block: i + 1, day }));

describe("fechas del viaje", () => {
  it("el 3 de enero de 2027 es domingo y el 6, miércoles", () => {
    expect(short("2027-01-03")).toBe("dom 3");
    expect(long("2027-01-06")).toBe("Mié 6 ene");
  });

  it("«hoy» es el día de Brasil: a las 23:30 de Buenos Aires del 5 ya es 6 en UTC pero sigue siendo 5 allá", () => {
    expect(todayISO(new Date("2027-01-06T02:30:00Z"))).toBe("2027-01-05");
  });

  it("el bloque de hoy sigue a la fecha aunque se hayan cruzado días", () => {
    const swapped = DAYS.map((d) => (d.block === 4 ? { ...d, day: "2027-01-07" } : d.block === 5 ? { ...d, day: "2027-01-06" } : d));
    expect(currentBlock(swapped, "2027-01-06")).toBe(5);
  });

  it("antes del viaje muestra el primer día y después el último", () => {
    expect(currentBlock(DAYS, "2026-12-21")).toBe(1);
    expect(currentBlock(DAYS, "2027-02-01")).toBe(8);
  });
});

describe("fechaHora", () => {
  // La hora es la argentina, esté donde esté el celular: el vuelo sale de Buenos Aires.
  it("escribe el vuelo en hora argentina", () => expect(fechaHora("2027-01-03T08:29:00Z")).toBe("Dom 3, 5:29"));
});
