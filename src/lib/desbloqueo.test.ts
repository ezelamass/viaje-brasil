import { describe, expect, it } from "vitest";
import { frenado, pasos } from "./desbloqueo";

describe("ruleta del desafío", () => {
  // Si no terminara en el objetivo, la animación mostraría una persona y la tarjeta otra.
  it("termina siempre en lo que tocó, sin repetir dos seguidas", () => {
    for (let k = 0; k < 50; k++) {
      const p = pasos(["a", "b", "c", "d"], "c", 14);
      expect(p).toHaveLength(14);
      expect(p[p.length - 1]).toBe("c");
      for (let i = 1; i < p.length; i++) expect(p[i]).not.toBe(p[i - 1]);
    }
  });

  it("no se cuelga con una sola opción", () => {
    expect(pasos(["a"], "a", 10)).toEqual(["a"]);
  });

  it("va frenando y no aburre: menos de 2,5 s", () => {
    const d = Array.from({ length: 14 }, (_, i) => frenado(i, 14));
    for (let i = 1; i < d.length; i++) expect(d[i]).toBeGreaterThanOrEqual(d[i - 1]);
    expect(d.reduce((a, b) => a + b, 0)).toBeLessThan(2500);
  });
});
