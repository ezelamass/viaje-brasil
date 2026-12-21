// Desafío de foto del día. Sin React y sin azar real: todos los celulares calculan
// las mismas duplas y los mismos desafíos a partir de la fecha, sin pedirle nada a la base.

export type Reto = { slug: string; text: string };
export type Pair = { a: string; b: string; reto: Reto };
export type RetoRow = { id: string; day: string; member: string; partner: string; slug: string; thumb: string; created_at: string; deleted_at: string | null };

/** Puntos para cada uno de la dupla al cumplir. Van a la tabla individual. */
export const RETO_POINTS = 3;
export const RETO_GAME = "Desafío del día";

// Se leen como "Vos y Juan: <texto>". Todos piden a los dos en la foto.
export const RETOS: Reto[] = [
  { slug: "caipi", text: "brindando con una caipirinha" },
  { slug: "ola", text: "saltando una ola al mismo tiempo" },
  { slug: "coco", text: "tomando de un coco" },
  { slug: "local", text: "con un brasilero que no conozcan" },
  { slug: "estatua", text: "imitando una estatua o un cartel" },
  { slug: "cima", text: "en lo más alto de una trilha" },
  { slug: "piramide", text: "en una pirámide humana de 4 o más" },
  { slug: "perro", text: "con un perro de la playa" },
  { slug: "atardecer", text: "de espaldas, mirando el atardecer" },
  { slug: "nuevo", text: "comiendo algo que nunca probaron" },
  { slug: "verdeamarelo", text: "con algo verde y amarillo" },
  { slug: "aire", text: "saltando, los dos en el aire" },
  { slug: "cocina", text: "cocinando para su equipo" },
  { slug: "vendedor", text: "con un vendedor de playa" },
  { slug: "misma-cara", text: "haciendo exactamente la misma cara" },
  { slug: "arena", text: "con uno enterrado en la arena" },
  { slug: "barco", text: "arriba de un barco o una lancha" },
  { slug: "camiseta", text: "con alguien con la camiseta de Brasil" },
  { slug: "acai", text: "compartiendo un açaí" },
  { slug: "portugues", text: "con un cartel en portugués que les dé risa" },
  { slug: "otro-equipo", text: "con alguien de cada equipo" },
  { slug: "pose-90", text: "recreando una foto de los 90" },
  { slug: "dormido", text: "con alguien dormido (y sin que se despierte)" },
  { slug: "mapa", text: "señalando un lugar en un mapa del viaje" },
  { slug: "fiesta", text: "bailando en una fiesta o un bar" },
  { slug: "bicho", text: "con un bicho que no sea un perro" },
];

const bySlug = new Map(RETOS.map((r) => [r.slug, r]));
export const retoOf = (slug: string) => bySlug.get(slug);

// ---------- Azar con semilla ----------

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32: el mismo texto da siempre la misma secuencia en cualquier celular. */
export function seeded(seed: string): () => number {
  let a = hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

function shuffled<T>(xs: readonly T[], rand: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/**
 * El programa entero del viaje, día por día. Se calcula de una vez porque cada día
 * depende de los anteriores: nadie repite dupla ni desafío mientras haya opciones.
 * Las duplas son de equipos distintos (la idea es mezclar al grupo).
 */
export function schedule(days: readonly string[], members: readonly string[], teamOf: (m: string) => string | undefined): Map<string, Pair[]> {
  const out = new Map<string, Pair[]>();
  const metPairs = new Set<string>();
  const done = new Map(members.map((m) => [m, new Set<string>()]));
  const sorted = [...days].sort();
  for (const day of sorted) {
    const rand = seeded(`retos|${day}`);
    // Varios intentos de armar duplas: el mejor es el que repite menos parejas y cruza equipos.
    let best: [string, string][] = [];
    let bestScore = Infinity;
    for (let t = 0; t < 60; t++) {
      const order = shuffled(members, rand);
      const pairs: [string, string][] = [];
      for (let i = 0; i + 1 < order.length; i += 2) pairs.push([order[i], order[i + 1]]);
      const score = pairs.reduce((s, [a, b]) => s + (teamOf(a) === teamOf(b) ? 10 : 0) + (metPairs.has(key(a, b)) ? 3 : 0), 0);
      if (score < bestScore) {
        best = pairs;
        bestScore = score;
        if (score === 0) break;
      }
    }
    const pool = shuffled(RETOS, rand);
    const used = new Set<string>();
    const pairs = best.map(([a, b]) => {
      const fresh = (r: Reto) => !used.has(r.slug) && !done.get(a)!.has(r.slug) && !done.get(b)!.has(r.slug);
      const reto = pool.find(fresh) ?? pool.find((r) => !used.has(r.slug)) ?? pool[0];
      used.add(reto.slug);
      done.get(a)!.add(reto.slug);
      done.get(b)!.add(reto.slug);
      metPairs.add(key(a, b));
      return { a, b, reto };
    });
    out.set(day, pairs);
  }
  return out;
}

/** La dupla de un viajero ese día, o undefined si ese día no hay desafío. */
export function pairOf(pairs: readonly Pair[] | undefined, me: string) {
  const p = pairs?.find((x) => x.a === me || x.b === me);
  return p && { partner: p.a === me ? p.b : p.a, reto: p.reto };
}

/** ¿Esta dupla ya cumplió ese día? Vale la foto que haya subido cualquiera de los dos. */
export function doneBy(rows: readonly RetoRow[], day: string, a: string, b: string) {
  return rows.find((r) => !r.deleted_at && r.day === day && key(r.member, r.partner) === key(a, b));
}
