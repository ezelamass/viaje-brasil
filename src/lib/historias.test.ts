import { describe, expect, it } from "vitest";
import type { Historia } from "../data/types";
import { hace } from "./days";
import { arranque, grupos, mover } from "./historias";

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
