import { describe, expect, it } from "vitest";
import { pendingVote, revealed, teamTotals, votable, votersOf } from "./derive";
import type { Meal, Point } from "../data/types";

const meal = (id: string, day: string, team_id: Meal["team_id"], slot: Meal["slot"] = "cena"): Meal => ({ id, day, slot, team_id, dish: null });

describe("voto", () => {
  const meals = [meal("a", "2027-01-04", "azul"), meal("b", "2027-01-05", "verde"), meal("c", "2027-01-07", "amarillo"), meal("d", "2027-01-05", null)];

  it("solo se votan comidas pasadas o de hoy y con equipo (como en cast_vote)", () => {
    expect(votable(meals, "2027-01-05").map((m) => m.id)).toEqual(["b", "a"]);
  });

  it("no le propone a nadie votar a su propio equipo", () => {
    // Eze es Verde: la comida «b» la cocinó su equipo.
    expect(pendingVote(meals, [], "eze", "2027-01-05")?.id).toBe("a");
    expect(pendingVote(meals, [{ meal_id: "a", voter: "eze" }], "eze", "2027-01-05")).toBeNull();
  });

  it("cuenta votantes distintos", () => {
    expect(votersOf([{ meal_id: "a", voter: "eze" }, { meal_id: "a", voter: "luan" }, { meal_id: "b", voter: "eze" }], "a")).toBe(2);
  });

  it("el revelado es a la hora exacta, no antes", () => {
    const trip = { name: "", start_date: null, end_date: null, ars_per_brl: null, chat_url: null, departs_at: null, prize: null, votes_reveal_at: "2027-01-10T23:00:00Z" };
    expect(revealed(trip, Date.parse("2027-01-10T22:59:59Z"))).toBe(false);
    expect(revealed(trip, Date.parse("2027-01-10T23:00:00Z"))).toBe(true);
    expect(revealed({ ...trip, votes_reveal_at: null })).toBe(false);
  });
});

describe("puntos", () => {
  it("suma por equipo, admite negativos y no cuenta los borrados", () => {
    const p = (team_id: Point["team_id"], amount: number, deleted_at: string | null = null): Point => ({ id: String(Math.random()), team_id, amount, reason: "x", created_by: "eze", created_at: "", deleted_at });
    expect(teamTotals([p("azul", 10), p("azul", -3), p("verde", 5, "2027-01-01"), p("amarillo", 20)])).toEqual({ azul: 7, verde: 0, amarillo: 20 });
  });
});
