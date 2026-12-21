// Lógica de los minijuegos y de la tabla individual. Sin React: se testea sola.

/** Entero al azar en [0, n). Usa crypto para que el impostor no sea predecible. */
export function randInt(n: number, rand: () => number = cryptoRand): number {
  return Math.floor(rand() * n);
}

function cryptoRand() {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] / 2 ** 32;
}

export function shuffle<T>(xs: readonly T[], rand?: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(i + 1, rand);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const pick = <T,>(xs: readonly T[], rand?: () => number): T => xs[randInt(xs.length, rand)];

export type ImpostorRound = { word: string; impostors: string[]; order: string[]; starter: string };

/**
 * Reparte una ronda: todos ven la misma palabra salvo el/los impostores.
 * El que arranca nunca es impostor: si arrancara, tendría que inventar sin pista
 * y se delata en la primera vuelta.
 */
export function dealImpostor(players: readonly string[], words: readonly string[], count = 1, rand?: () => number): ImpostorRound {
  if (players.length < 3) throw new Error("Hacen falta al menos 3 jugadores.");
  const n = Math.max(1, Math.min(count, Math.floor((players.length - 1) / 2)));
  const order = shuffle(players, rand);
  const impostors = shuffle(players, rand).slice(0, n);
  const honest = order.filter((p) => !impostors.includes(p));
  return { word: pick(words, rand), impostors, order, starter: pick(honest, rand) };
}

/** Cuántos impostores tiene sentido ofrecer según la cantidad de jugadores. */
export const maxImpostors = (players: number) => (players >= 8 ? 2 : 1);

export type Win = { id: string; game: string; member: string; points: number; created_by: string; created_at: string; deleted_at: string | null };
export type Standing = { member: string; points: number; wins: number; rank: number };

/**
 * Tabla individual: suma de puntos de todo el viaje. Empatados comparten puesto
 * (1, 1, 3), así el premio no lo decide el orden alfabético. Los que no ganaron
 * nada aparecen igual, con 0, para que nadie quede afuera de la tabla.
 */
export function standings(wins: readonly Win[], members: readonly string[]): Standing[] {
  const acc = new Map(members.map((m) => [m, { member: m, points: 0, wins: 0 }]));
  for (const w of wins) {
    if (w.deleted_at) continue;
    const s = acc.get(w.member);
    if (!s) continue;
    s.points += w.points;
    s.wins += 1;
  }
  const rows = [...acc.values()].sort((a, b) => b.points - a.points || b.wins - a.wins);
  let rank = 0;
  return rows.map((r, i) => {
    const prev = rows[i - 1];
    if (!prev || prev.points !== r.points || prev.wins !== r.wins) rank = i + 1;
    return { ...r, rank };
  });
}

/** Los que van primeros (puede haber empate). Vacío si nadie sumó todavía. */
export const leaders = (rows: readonly Standing[]) => rows.filter((r) => r.rank === 1 && r.points > 0);

/** Formato del reloj de los juegos con tiempo. */
export const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.max(0, sec) % 60).padStart(2, "0")}`;
