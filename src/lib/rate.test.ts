import { describe, expect, it } from "vitest";
import { rateDeArq, rateDeCripto } from "./rate";

// Respuestas reales del 22/12/2026.
const T = 1797910491;
const pix = (o: object = {}) => ({ belopix: { "BRL-ARS": { ask: 321.187, bid: 305.954, time: T } }, dolarapp: { "BRL-ARS": { ask: 312.185, bid: 308.205, time: T, ...o } } });
const ahora = (T + 60) * 1000;
const dolares = [{ casa: "mayorista", venta: 1628 }, { casa: "cripto", venta: 1755.56, fechaActualizacion: "2026-12-22T02:35:00.000Z" }];

describe("cotización del real", () => {
  it("es la de ARQ, y la de comprar reales (ask), no la de venderlos", () => {
    expect(rateDeArq(pix(), ahora)).toEqual({ arsPerBrl: 312.185, updatedAt: "2026-12-22T03:34:51.000Z", fuente: "ARQ" });
  });
  it("vieja, vacía o absurda no vale: pasa al plan B", () => {
    expect(() => rateDeArq(pix(), ahora + 4 * 3_600_000)).toThrow();
    for (const ask of [0, null, "x", 3.12, 312185]) expect(() => rateDeArq(pix({ ask }), ahora)).toThrow();
    for (const b of [null, {}, { dolarapp: {} }]) expect(() => rateDeArq(b, ahora)).toThrow();
  });
  it("plan B: real a dólar oficial, y dólar a pesos cripto venta", () => {
    const r = rateDeCripto(dolares, { venta: 288.0358 });
    expect(r).toMatchObject({ fuente: "cripto", usdArs: 1755.56 });
    expect(r.arsPerBrl).toBeCloseTo((1755.56 * 288.0358) / 1628, 3); // 5,65 reales por dólar → 310,6
    expect(Math.abs(r.arsPerBrl - 312.185) / 312.185).toBeLessThan(0.01); // a menos de 1 % de ARQ
  });
  it("una respuesta rota no se convierte en una cotización de 0", () => {
    expect(() => rateDeCripto(null, null)).toThrow();
    expect(() => rateDeCripto(dolares, {})).toThrow();
    expect(() => rateDeCripto([{ casa: "cripto", venta: 1755 }], { venta: 288 })).toThrow();
  });
});
