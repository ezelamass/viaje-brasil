import { describe, expect, it } from "vitest";
import { lugarChica, recorte } from "./dosfotos";

describe("dos fotos en una", () => {
  it("recorta al centro sin salirse, parada o acostada", () => {
    expect(recorte(1080, 1920)).toEqual({ x: 0, y: 240, w: 1080, h: 1440 });
    expect(recorte(1920, 1080)).toEqual({ x: 555, y: 0, w: 810, h: 1080 });
    expect(recorte(1080, 1440)).toEqual({ x: 0, y: 0, w: 1080, h: 1440 });
  });
  it("la chica entra entera, arriba a la derecha, también en la miniatura cuadrada", () => {
    for (const W of [1080, 240]) {
      const l = lugarChica(W);
      expect(l.x).toBeGreaterThan(W / 2);
      expect(l.x + l.w + l.borde).toBeLessThan(W);
      expect(l.y - l.borde).toBeGreaterThan(0);
      expect(l.y + l.h).toBeLessThan(W / 2);
    }
  });
});
