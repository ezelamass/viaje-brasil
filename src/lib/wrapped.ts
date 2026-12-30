// "Wrapped" del viaje: los números que se cuentan el último día. Sin React: se testea solo.
import type { Expense, Plan, Point, TeamId, VoteResult, Win } from "../data/types";
import { RETO_GAME, type RetoRow } from "./retos";
import { leaders, standings } from "./games";
import { teamTotals } from "./derive";
import { cuentas, type PremioLike } from "./balances";

export type Wrapped = {
  days: number;
  spent: { total: number; count: number; mine: number; biggest: { title: string; cents: number } | null; banker: { member: string; cents: number } | null };
  plans: { total: number; playa: number; trilha: number; barco: number };
  chef: VoteResult | null;
  games: { played: number; champions: string[]; top: number; me: { rank: number; points: number } | null; favorite: string | null };
  retos: { done: number; mine: number; thumbs: string[]; bestDuo: { a: string; b: string } | null };
  teams: { winner: TeamId | null; totals: Record<TeamId, number> };
};

const most = <K,>(m: Map<K, number>): [K, number] | null => [...m.entries()].sort((a, b) => b[1] - a[1])[0] ?? null;

export function wrapped(input: { me: string | null; members: readonly string[]; days: number; expenses: readonly Expense[]; plans: readonly Plan[]; wins: readonly Win[]; retos: readonly RetoRow[]; points: readonly Point[]; votes: readonly VoteResult[]; premios?: readonly PremioLike[] }): Wrapped {
  const { me, members } = input;

  // Plata: solo gastos (las transferencias entre amigos no son consumo).
  const exp = input.expenses.filter((e) => !e.deleted_at && e.kind === "expense");
  const paid = new Map<string, number>();
  // Lo mismo que muestra Gastos en «Te toca», con los premios descontados.
  const mine = (me && cuentas(exp, input.premios ?? [], members).filas[me]?.toca) || 0;
  for (const e of exp) paid.set(e.payer, (paid.get(e.payer) ?? 0) + e.amount_brl_cents);
  const big = [...exp].sort((a, b) => b.amount_brl_cents - a.amount_brl_cents)[0];
  const banker = most(paid);

  const ps = input.plans.filter((p) => !p.deleted_at && p.block != null);

  const ok = input.wins.filter((w) => !w.deleted_at);
  const rows = standings(ok, members);
  const top = leaders(rows);
  const byGame = new Map<string, number>();
  // Los desafíos tienen su propia historia: acá cuentan los juegos.
  // Por partida y no por ganador: los de una misma partida se anotan juntos, y un juego por equipos sumaría seis.
  const partidas = new Set(ok.filter((w) => w.game !== RETO_GAME).map((w) => `${w.created_at}|${w.game}`));
  for (const k of partidas) {
    const game = k.slice(k.indexOf("|") + 1);
    byGame.set(game, (byGame.get(game) ?? 0) + 1);
  }
  const mineRow = me ? rows.find((r) => r.member === me) : undefined;

  const rs = input.retos.filter((r) => !r.deleted_at);
  // La dupla que más desafíos cumplió junta (con la misma persona, en distintos días).
  const duos = new Map<string, number>();
  for (const r of rs) {
    const k = [r.member, r.partner].sort().join("|");
    duos.set(k, (duos.get(k) ?? 0) + 1);
  }
  const duo = most(duos);

  const totals = teamTotals(input.points as Point[]);
  const tw = (Object.entries(totals) as [TeamId, number][]).sort((a, b) => b[1] - a[1]);

  return {
    days: input.days,
    spent: {
      total: exp.reduce((s, e) => s + e.amount_brl_cents, 0),
      count: exp.length,
      mine,
      biggest: big ? { title: big.title, cents: big.amount_brl_cents } : null,
      banker: banker && { member: banker[0], cents: banker[1] },
    },
    plans: { total: ps.length, playa: ps.filter((p) => p.kind === "playa").length, trilha: ps.filter((p) => p.kind === "trilha").length, barco: ps.filter((p) => p.kind === "barco").length },
    chef: [...input.votes].sort((a, b) => b.average - a.average)[0] ?? null,
    games: {
      played: ok.length,
      champions: top.map((r) => r.member),
      top: top[0]?.points ?? 0,
      me: mineRow ? { rank: mineRow.points ? mineRow.rank : 0, points: mineRow.points } : null,
      favorite: most(byGame)?.[0] ?? null,
    },
    retos: {
      done: rs.length,
      mine: me ? rs.filter((r) => r.member === me || r.partner === me).length : 0,
      thumbs: rs.slice(0, 9).map((r) => r.thumb),
      bestDuo: duo && duo[1] > 1 ? { a: duo[0].split("|")[0], b: duo[0].split("|")[1] } : null,
    },
    // Empate en el primer puesto: no hay ganador que anunciar.
    teams: { winner: tw[0][1] > 0 && tw[0][1] !== tw[1][1] ? tw[0][0] : null, totals },
  };
}

/** El Wrapped se abre el último día del viaje y queda disponible después. */
export const wrappedOpen = (today: string, end: string | null | undefined) => !!end && today >= end;
