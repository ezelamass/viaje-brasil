import { describe, expect, it } from "vitest";
import { rateFromApi } from "./rate";

describe("rateFromApi", () => {
  it("1 real = dólar cripto ÷ 5,7", () => {
    expect(rateFromApi({ venta: 1748.64, fechaActualizacion: "2026-12-20T21:23:00.000Z" }).arsPerBrl).toBe(306.78);
  });
  it("una respuesta rota no se convierte en una cotización de 0", () => {
    expect(() => rateFromApi({ venta: null })).toThrow();
    expect(() => rateFromApi({})).toThrow();
  });
});
