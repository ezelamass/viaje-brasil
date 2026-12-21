import { describe, expect, it } from "vitest";
import { dealImpostor, leaders, maxImpostors, mmss, shuffle, standings, type Win } from "./games";

const seq = (...xs: number[]) => {
  let i = 0;
  return () => xs[i++ % xs.length];
};
const P = ["a", "b", "c", "d", "e"];
const win = (member: string, points: number, extra: Partial<Win> = {}): Win => ({ id: member + points + Math.random(), game: "Impostor", member, points, created_by: "eze", created_at: "", deleted_at: null, ...extra });

describe("dealImpostor", () => {
  it("todos menos el impostor ven la palabra, y el que arranca nunca es impostor", () => {
    for (let i = 0; i < 200; i++) {
      const r = dealImpostor(P, ["Caipirinha", "Barco"]);
      expect(r.impostors).toHaveLength(1);
      expect(P).toContain(r.impostors[0]);
      expect(r.impostors).not.toContain(r.starter);
      expect([...r.order].sort()).toEqual(P);
    }
  });
  it("con pocos jugadores no deja más impostores que honestos", () => {
    expect(dealImpostor(["a", "b", "c"], ["x"], 3).impostors).toHaveLength(1);
    expect(dealImpostor(P, ["x"], 2).impostors).toHaveLength(2);
    expect(maxImpostors(7)).toBe(1);
    expect(maxImpostors(12)).toBe(2);
  });
  it("con menos de 3 no se puede jugar", () => {
    expect(() => dealImpostor(["a", "b"], ["x"])).toThrow();
  });
});

describe("shuffle", () => {
  it("no pierde ni duplica elementos", () => {
    expect(shuffle(P, seq(0.9, 0.1, 0.5, 0.3)).sort()).toEqual(P);
  });
});

describe("standings", () => {
  it("suma todo el viaje e ignora las bajas (Deshacer)", () => {
    const s = standings([win("a", 3), win("a", 2), win("b", 10, { deleted_at: "x" }), win("b", 1)], P);
    expect(s[0]).toMatchObject({ member: "a", points: 5, wins: 2, rank: 1 });
    expect(s.find((x) => x.member === "b")?.points).toBe(1);
  });
  it("los empatados comparten puesto, así el premio no lo decide el orden", () => {
    const s = standings([win("a", 3), win("b", 3), win("c", 1)], P);
    expect(s.map((x) => x.rank).slice(0, 3)).toEqual([1, 1, 3]);
    expect(leaders(s).map((x) => x.member).sort()).toEqual(["a", "b"]);
  });
  it("a igual puntaje desempata quien ganó más veces", () => {
    const s = standings([win("a", 3), win("b", 2), win("b", 1)], P);
    expect(s[0].member).toBe("b");
    expect(s[1].rank).toBe(2);
  });
  it("sin puntos no hay líder, pero todos aparecen en la tabla", () => {
    const s = standings([], P);
    expect(s).toHaveLength(5);
    expect(leaders(s)).toEqual([]);
  });
  it("ignora ganadores que no son del grupo", () => {
    expect(standings([win("zz", 5)], P).every((x) => x.points === 0)).toBe(true);
  });
});

it("mmss", () => {
  expect(mmss(65)).toBe("1:05");
  expect(mmss(0)).toBe("0:00");
});
