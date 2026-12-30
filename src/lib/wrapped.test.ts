import { describe, expect, it } from "vitest";
import { wrapped, wrappedOpen } from "./wrapped";
import type { Expense, Point, Win } from "../data/types";
import type { RetoRow } from "./retos";

const members = ["a", "b", "c", "d"];
const exp = (o: Partial<Expense>): Expense => ({ id: Math.random().toString(), kind: "expense", title: "x", amount_cents: 0, currency: "BRL", ars_per_brl: null, amount_brl_cents: 0, payer: "a", split: members, spent_on: "2027-01-04", created_by: "a", created_at: "", deleted_at: null, ...o });
const win = (member: string, points: number, game = "Impostor", cuando = Math.random().toString()): Win => ({ id: Math.random().toString(), game, member, points, created_by: "a", created_at: cuando, deleted_at: null });
const reto = (member: string, partner: string): RetoRow => ({ id: Math.random().toString(), day: "2027-01-04", member, partner, slug: "x", thumb: "t", created_at: "", deleted_at: null });
const pt = (team_id: Point["team_id"], amount: number): Point => ({ id: Math.random().toString(), team_id, amount, reason: "", created_by: "a", created_at: "", deleted_at: null });

const empty = { me: "a", members, days: 8, expenses: [], plans: [], wins: [], retos: [], points: [], votes: [] };

describe("wrapped", () => {
  it("lo más jugado cuenta partidas, no ganadores", () => {
    const w = wrapped({ ...empty, wins: [...members.map((m) => win(m, 3, "Código secreto", "x")), win("a", 1, "Trivia"), win("b", 1, "Trivia")] });
    expect(w.games.favorite).toBe("Trivia");
  });
  it("no cuenta transferencias ni gastos borrados como consumo", () => {
    const w = wrapped({ ...empty, expenses: [exp({ amount_brl_cents: 40000, title: "Súper", payer: "b" }), exp({ kind: "transfer", amount_brl_cents: 99999 }), exp({ amount_brl_cents: 5000, deleted_at: "x" }), exp({ amount_brl_cents: 2000, split: ["b"] })] });
    expect(w.spent.total).toBe(42000);
    expect(w.spent.mine).toBe(10000);
    expect(w.spent.biggest).toEqual({ title: "Súper", cents: 40000 });
    expect(w.spent.banker).toEqual({ member: "b", cents: 40000 });
  });

  it("campeón, mi puesto y el juego más jugado", () => {
    const w = wrapped({ ...empty, wins: [win("b", 5), win("a", 3, "Bomba"), win("c", 1, "Bomba")] });
    expect(w.games.champions).toEqual(["b"]);
    expect(w.games.me).toEqual({ rank: 2, points: 3 });
    expect(w.games.favorite).toBe("Bomba");
  });

  it("cuenta mis desafíos aunque la foto la haya subido mi dupla", () => {
    const w = wrapped({ ...empty, retos: [reto("b", "a"), reto("a", "b"), reto("c", "d")] });
    expect(w.retos).toMatchObject({ done: 3, mine: 2, bestDuo: { a: "a", b: "b" } });
  });

  it("sin datos no inventa un ganador", () => {
    const w = wrapped(empty);
    expect(w.teams.winner).toBeNull();
    expect(w.games.champions).toEqual([]);
    expect(w.spent.banker).toBeNull();
    expect(wrapped({ ...empty, points: [pt("verde", 5), pt("azul", 5)] }).teams.winner).toBeNull();
    expect(wrapped({ ...empty, points: [pt("verde", 6), pt("azul", 5)] }).teams.winner).toBe("verde");
  });

  it("se abre el último día", () => {
    expect(wrappedOpen("2027-01-09", "2027-01-10")).toBe(false);
    expect(wrappedOpen("2027-01-10", "2027-01-10")).toBe(true);
    expect(wrappedOpen("2027-01-10", null)).toBe(false);
  });
});
