import { describe, expect, it } from "vitest";
import { countdown, historiasDesde, isPrevia, lectura, startMs } from "./previa";

describe("previa", () => {
  // El corte es el día de Brasil: el 2 de enero a la noche todavía es previa, el 3 ya no.
  it("es previa hasta el día anterior al arranque", () => {
    expect(isPrevia("2027-01-02", "2027-01-03")).toBe(true);
    expect(isPrevia("2027-01-03", "2027-01-03")).toBe(false);
    expect(isPrevia("2027-01-11", "2027-01-03")).toBe(false);
  });

  it("sin datos de la base usa el 3 de enero", () => {
    expect(isPrevia("2026-12-21", null)).toBe(true);
  });

  // 00:00 en Florianópolis son las 03:00 UTC.
  it("la cuenta regresiva apunta a la medianoche de Brasil", () => {
    expect(new Date(startMs("2027-01-03")).toISOString()).toBe("2027-01-03T03:00:00.000Z");
  });

  it("descompone lo que falta y no baja de cero", () => {
    const target = startMs("2027-01-03");
    expect(countdown(target, target - (2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000)).toEqual({ d: 2, h: 3, m: 4, s: 5, done: false });
    expect(countdown(target, target + 1000)).toEqual({ d: 0, h: 0, m: 0, s: 0, done: true });
  });

  it("las historias se habilitan cuando quedan 24 horas justas", () => {
    const target = startMs("2027-01-03");
    expect(countdown(target, historiasDesde(target))).toMatchObject({ d: 1, h: 0, m: 0, s: 0 });
  });

  it("el número grande es la unidad más grande que queda", () => {
    const f = (d: number, h: number, m: number, s: number) => lectura({ d, h, m, s, done: false });
    expect(f(11, 0, 5, 9)).toMatchObject({ falta: "Faltan", grande: { n: 11, u: "días" } });
    expect(f(11, 0, 5, 9).resto.map((x) => x.n)).toEqual([0, 5, 9]);
    expect(f(1, 2, 0, 0)).toMatchObject({ falta: "Falta", grande: { n: 1, u: "día" } });
    expect(f(0, 20, 1, 2)).toMatchObject({ grande: { n: 20, u: "horas" } });
    expect(f(0, 0, 0, 1)).toMatchObject({ falta: "Falta", grande: { n: 1, u: "segundo" }, resto: [] });
  });
});
