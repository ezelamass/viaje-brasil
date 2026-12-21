// Cuentas derivadas que usan varias pantallas.
import type { Meal, Plan, Point, TeamId, Trip, TripDay, VoteStatus } from "../data/types";
import { MEMBERS, teamOf } from "../data/roster";

const PERIOD_ORDER = { dia: 0, manana: 1, tarde: 2, noche: 3 } as const;
export const sortPlans = (ps: Plan[]) => [...ps].sort((a, b) => PERIOD_ORDER[a.period] - PERIOD_ORDER[b.period] || a.created_at.localeCompare(b.created_at));

export const dayOfBlock = (days: TripDay[], block: number | null) => days.find((d) => d.block === block)?.day ?? null;
export const blockOfDay = (days: TripDay[], day: string) => days.find((d) => d.day === day)?.block ?? null;

export function teamTotals(points: Point[]): Record<TeamId, number> {
  const t: Record<TeamId, number> = { azul: 0, verde: 0, amarillo: 0 };
  for (const p of points) if (!p.deleted_at) t[p.team_id] += p.amount;
  return t;
}

export const revealed = (trip: Trip | undefined, now = Date.now()) => !!trip?.votes_reveal_at && now >= Date.parse(trip.votes_reveal_at);

/** Jurados de una comida: los 8 que no son del equipo que cocinó. */
export const jurors = (cook: TeamId) => MEMBERS.filter((m) => m.team_id !== cook).length;

/**
 * Comidas que ya se pueden votar: con equipo asignado y de hoy para atrás.
 * Igual que la condición de cast_vote() en la base.
 */
export const votable = (meals: Meal[], today: string) => meals.filter((m) => m.team_id && m.day <= today).sort((a, b) => b.day.localeCompare(a.day) || (a.slot === "cena" ? -1 : 1));

/** La próxima comida que me toca votar, o null. */
export function pendingVote(meals: Meal[], status: VoteStatus[], me: string, today: string) {
  const myTeam = teamOf(me);
  return votable(meals, today).find((m) => m.team_id !== myTeam && !status.some((s) => s.meal_id === m.id && s.voter === me)) ?? null;
}

export const votersOf = (status: VoteStatus[], mealId: string) => new Set(status.filter((s) => s.meal_id === mealId).map((s) => s.voter)).size;

export function durationLabel(p: Pick<Plan, "duration_min" | "duration_max">) {
  if (!p.duration_min) return null;
  return p.duration_max && p.duration_max !== p.duration_min ? `${p.duration_min}–${p.duration_max}'` : `${p.duration_min}'`;
}

export const DIFF = { facil: "Fácil", media: "Media", dificil: "Difícil" } as const;
export const PERIOD = { dia: "Día", manana: "Mañana", tarde: "Tarde", noche: "Noche" } as const;
