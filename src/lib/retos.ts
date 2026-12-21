// Desafío de foto del día. Sin React y sin azar real: todos los celulares calculan
// las mismas duplas y los mismos desafíos a partir de la fecha, sin pedirle nada a la base.

/** `name` va debajo del dibujo; `text` completa "Foto con Juan y …". */
export type Reto = { slug: string; emoji: string; name: string; text: string };
export type Pair = { a: string; b: string; reto: Reto };
export type RetoRow = { id: string; day: string; member: string; partner: string; slug: string; thumb: string; created_at: string; deleted_at: string | null };

/** Puntos para cada uno de la dupla al cumplir. Van a la tabla individual. */
export const RETO_POINTS = 3;
export const RETO_GAME = "Desafío del día";

// La foto lleva a los dos de la dupla y algo raro. Se leen "Foto con Juan y <text>".
// Todo se consigue en la casa, la playa o un súper: si no se puede hacer ese día, no es divertido.
export const RETOS: Reto[] = [
  { slug: "cartel", emoji: "🪧", name: "Cartel raro", text: "un cartel en portugués que diga algo raro" },
  { slug: "zapatilla", emoji: "👟", name: "Zapatilla", text: "una zapatilla pegada a la cara, como si fuera un teléfono" },
  { slug: "bebida", emoji: "🍾", name: "Bebida misteriosa", text: "una botella de una bebida brasilera que no conozcan" },
  { slug: "ojota", emoji: "🩴", name: "Ojota", text: "una ojota de sombrero" },
  { slug: "coco", emoji: "🥥", name: "Coco", text: "un coco con cara dibujada" },
  { slug: "anana", emoji: "🍍", name: "Ananá", text: "un ananá con anteojos de sol" },
  { slug: "sandia", emoji: "🍉", name: "Sandía", text: "una sandía en brazos, como si fuera un bebé" },
  { slug: "banana", emoji: "🍌", name: "Banana", text: "una banana cada uno, en plena llamada" },
  { slug: "papel", emoji: "🧻", name: "Papel higiénico", text: "un rollo de papel higiénico de trofeo" },
  { slug: "sarten", emoji: "🍳", name: "Sartén", text: "una sartén de raqueta, en pleno partido" },
  { slug: "escoba", emoji: "🧹", name: "Escoba", text: "una escoba de guitarra, en pleno recital" },
  { slug: "balde", emoji: "🪣", name: "Balde", text: "un balde en la cabeza" },
  { slug: "snack", emoji: "🍿", name: "Snack raro", text: "un snack con un sabor que en Argentina no existe" },
  { slug: "fruta", emoji: "🥭", name: "Fruta desconocida", text: "una fruta que no sepan cómo se llama" },
  { slug: "salsa", emoji: "🌶️", name: "Picante", text: "la salsa más picante que encuentren (y la cara de probarla)" },
  { slug: "camiseta", emoji: "👕", name: "Camiseta de Brasil", text: "un desconocido con la camiseta de Brasil" },
  { slug: "vendedor", emoji: "🍢", name: "Vendedor de playa", text: "un vendedor de playa y lo que vende" },
  { slug: "perro", emoji: "🐕", name: "Perro ajeno", text: "un perro que no sea de ustedes" },
  { slug: "inflable", emoji: "🛟", name: "Inflable", text: "un inflable ridículo" },
  { slug: "sombrilla", emoji: "⛱️", name: "Sombrilla", text: "una sombrilla abierta en un lugar donde no va" },
  { slug: "peluche", emoji: "🧸", name: "Peluche", text: "un peluche o muñeco que encuentren por ahí" },
  { slug: "estatua", emoji: "🗿", name: "Estatua", text: "una estatua, copiándole la pose" },
  { slug: "carrito", emoji: "🛒", name: "Carrito", text: "un carrito de súper, uno adentro" },
  { slug: "real", emoji: "💵", name: "Billete", text: "un billete de real en la frente" },
  { slug: "anteojos", emoji: "🕶️", name: "Anteojos", text: "los anteojos más feos de la feria" },
  { slug: "gorro", emoji: "👒", name: "Sombrero", text: "un sombrero que le pidan prestado a alguien" },
  { slug: "espuma", emoji: "🧴", name: "Protector", text: "bigotes hechos con protector solar" },
  { slug: "hielo", emoji: "🧊", name: "Hielo", text: "un hielo cada uno en la boca" },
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
