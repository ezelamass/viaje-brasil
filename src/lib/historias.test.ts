import { describe, expect, it } from "vitest";
import type { Historia } from "../data/types";
import { hace } from "./days";
import { acotar, aFoto, aPantalla, arranque, grupos, marco, mover } from "./historias";

const h = (id: string, member: string, t: string): Historia => ({ id, member, caption: null, reply_to: null, con_foto: true, created_at: `2027-01-04T${t}:00Z` });
const rows = [h("a", "eze", "10:00"), h("b", "mica", "11:00"), h("c", "eze", "12:00"), h("d", "juan", "09:00")];

describe("historias", () => {
  it("agrupa por persona y pone primero lo que no viste, lo más nuevo adelante", () => {
    expect(grupos(rows, new Set()).map((g) => g.member)).toEqual(["eze", "mica", "juan"]);
    expect(grupos(rows, new Set(["a", "c"])).map((g) => [g.member, g.nuevas])).toEqual([["mica", true], ["juan", true], ["eze", false]]);
  });
  it("arranca en la primera sin ver", () => {
    const eze = rows.filter((r) => r.member === "eze");
    expect(arranque(eze, new Set(["a"]))).toBe(1);
    expect(arranque(eze, new Set(["a", "c"]))).toBe(0);
  });
  it("pasa de historia, después de persona, y termina", () => {
    const gs = [{ items: [1, 2] }, { items: [3] }];
    expect(mover(gs, 0, 0, 1)).toEqual({ g: 0, i: 1 });
    expect(mover(gs, 0, 1, 1)).toEqual({ g: 1, i: 0 });
    expect(mover(gs, 1, 0, 1)).toBeNull();
    expect(mover(gs, 1, 0, -1)).toEqual({ g: 0, i: 1 });
    expect(mover(gs, 0, 0, -1)).toEqual({ g: 0, i: 0 });
  });
  it("dice cuándo, corto", () => {
    const now = Date.parse("2027-01-04T15:00:00Z");
    expect(hace("2027-01-04T14:59:40Z", now)).toBe("recién");
    expect(hace("2027-01-04T14:55:00Z", now)).toBe("hace 5 min");
    expect(hace("2027-01-04T10:00:00Z", now)).toBe("hace 5 h");
    // 1:30 UTC del 3 todavía es el 2 a la noche en Brasil.
    expect(hace("2027-01-03T01:30:00Z", now)).toBe("Sáb 2 ene");
  });
});

describe("dónde va el texto", () => {
  const cel = { w: 400, h: 800 };
  it("queda sobre lo mismo en otro celular, con foto parada o apaisada", () => {
    for (const foto of [{ w: 1080, h: 1440 }, { w: 1440, h: 1080 }, { w: 1080, h: 1920 }]) {
      const p = aFoto({ x: 120, y: 330 }, cel, foto);
      const m = marco({ w: 360, h: 640 }, foto);
      const q = aPantalla(p, { w: 360, h: 640 }, foto);
      expect((q.x - m.x) / m.w).toBeCloseTo(p.x, 6);
      expect((q.y - m.y) / m.h).toBeCloseTo(p.y, 6);
      const vuelta = aPantalla(p, cel, foto);
      expect(Math.hypot(vuelta.x - 120, vuelta.y - 330)).toBeLessThan(0.2);
    }
  });
  it("nunca se sale ni queda abajo de los botones", () => {
    const m = { arriba: 60, abajo: 100, lado: 12 };
    expect(acotar({ x: -50, y: 5000 }, cel, { w: 200, h: 40 }, m)).toEqual({ x: 112, y: 680 });
    expect(acotar({ x: 999, y: -9 }, cel, { w: 200, h: 40 }, m)).toEqual({ x: 288, y: 80 });
    expect(acotar({ x: 1, y: 400 }, cel, { w: 390, h: 40 }, m).x).toBe(200); // no entra con margen: centrado
  });
});
