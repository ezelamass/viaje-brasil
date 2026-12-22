// La "previa": antes de que arranque el viaje la app muestra solo la cuenta
// regresiva, el chat del Airbnb, los datos clave y el itinerario.

/** Fecha de arranque si la base todavía no respondió (primera apertura sin señal). */
export const DEFAULT_START = "2027-01-03";

/** Es previa mientras "hoy" (en hora de Brasil) sea anterior al primer día. */
export const isPrevia = (today: string, start: string | null | undefined) => today < (start || DEFAULT_START);

/** Medianoche del primer día en Brasil. Brasil no tiene horario de verano desde 2019: siempre -03:00. */
export const startMs = (start: string | null | undefined) => Date.parse(`${start || DEFAULT_START}T00:00:00-03:00`);

/** Las historias se habilitan solas cuando a la cuenta regresiva le quedan 24 horas. */
export const historiasDesde = (targetMs: number) => targetMs - 86_400_000;

/** Lo que falta, en días, horas, minutos y segundos. Nunca negativo. */
export function countdown(targetMs: number, nowMs: number) {
  const t = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  return { d: Math.floor(t / 86400), h: Math.floor((t % 86400) / 3600), m: Math.floor((t % 3600) / 60), s: t % 60, done: t === 0 };
}

/** Cómo se lee la cuenta: el número grande es lo más grande que queda (días, horas, minutos, segundos) y el resto va chico. */
export function lectura(c: ReturnType<typeof countdown>) {
  const p = (n: number, uno: string, varios: string) => ({ n, u: n === 1 ? uno : varios });
  const todo = [p(c.d, "día", "días"), p(c.h, "hora", "horas"), p(c.m, "minuto", "minutos"), p(c.s, "segundo", "segundos")];
  const i = Math.max(0, todo.findIndex((x) => x.n > 0));
  return { grande: todo[i], resto: todo.slice(i + 1), falta: todo[i].n === 1 ? "Falta" : "Faltan" };
}
