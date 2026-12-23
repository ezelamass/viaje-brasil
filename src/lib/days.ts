// Fechas del viaje. Todo se piensa en hora de Brasil (America/Sao_Paulo):
// "hoy" para un gasto o para votar es el día de allá, no el del celular.

export const TZ = "America/Sao_Paulo";

/** Para probar la app en otra fecha: `?hoy=2027-01-05`. Solo cambia "hoy", no la hora real. */
function forcedToday(): string | null {
  if (typeof window === "undefined") return null;
  const v = new URLSearchParams(window.location.search).get("hoy");
  return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
}

export function todayISO(now?: Date): string {
  if (!now) {
    const f = forcedToday();
    if (f) return f;
    now = new Date();
  }
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

const DOW = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MON = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function parts(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { y, m, d, dow };
}

/** "mié" */
export const dow = (iso: string) => DOW[parts(iso).dow];
/** 6 */
export const dayNum = (iso: string) => parts(iso).d;
/** "mié 6" */
export const short = (iso: string) => `${dow(iso)} ${dayNum(iso)}`;
/** "Mié 6 ene" */
export function long(iso: string) {
  const p = parts(iso);
  const s = `${DOW[p.dow]} ${p.d} ${MON[p.m - 1]}`;
  return s[0].toUpperCase() + s.slice(1);
}
/** "Mié 6" */
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function addDays(iso: string, n: number): string {
  const p = parts(iso);
  return new Date(Date.UTC(p.y, p.m - 1, p.d + n)).toISOString().slice(0, 10);
}

export function range(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Cuándo pasó algo, corto: "recién", "hace 5 min", "hace 3 h", "Lun 21 dic". */
export function hace(iso: string, now = Date.now()): string {
  const min = Math.floor((now - Date.parse(iso)) / 60_000);
  if (min < 1) return "recién";
  if (min < 60) return `hace ${min} min`;
  if (min < 24 * 60) return `hace ${Math.floor(min / 60)} h`;
  return long(todayISO(new Date(iso)));
}

export type TripDay = { block: number; day: string };

/**
 * El bloque que se muestra al abrir Plan: el de hoy si el viaje está en
 * curso; si no empezó, el primero; si terminó, el último.
 */
export function currentBlock(days: TripDay[], today: string): number {
  if (!days.length) return 1;
  const sorted = [...days].sort((a, b) => a.day.localeCompare(b.day));
  const hit = sorted.find((d) => d.day === today);
  if (hit) return hit.block;
  if (today < sorted[0].day) return sorted[0].block;
  if (today > sorted[sorted.length - 1].day) return sorted[sorted.length - 1].block;
  // Un hueco en el medio no debería existir; caer en el siguiente.
  return (sorted.find((d) => d.day > today) ?? sorted[0]).block;
}

/** Un momento en hora argentina, corto: "Dom 3, 5:29". */
export function fechaHora(iso: string): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", weekday: "short", day: "numeric", hour: "numeric", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value]),
  );
  return `${cap(p.weekday.replace(".", ""))} ${p.day}, ${Number(p.hour)}:${p.minute}`;
}
