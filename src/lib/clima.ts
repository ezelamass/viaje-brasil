// Clima y mar de Floripa con Open-Meteo: gratis, sin clave y con CORS, así que lo pide
// cada celular directo. Pronóstico a 16 días; el del mar llega a ~8 (más allá viene vacío).

// Lagoa / Barra da Lagoa para el clima; un punto en el mar, frente a la costa este, para olas y agua.
const LAND = { lat: -27.575, lon: -48.43 };
const SEA = { lat: -27.58, lon: -48.38 };
const TZQ = "timezone=America%2FSao_Paulo&forecast_days=16";

export type Sky = "sol" | "nubes" | "niebla" | "llovizna" | "lluvia" | "tormenta";
export type DayWeather = {
  day: string;
  sky: Sky;
  label: string;
  tmax: number;
  tmin: number;
  rain: number | null; // probabilidad máxima de lluvia, %
  wind: number | null; // km/h
  uv: number | null;
  wave: number | null; // metros
  water: number | null; // °C, promedio del día
};
export type Verdict = { tone: "playa" | "ojo" | "trilha"; text: string };

/** Código WMO → cielo. https://open-meteo.com/en/docs (weather_code) */
export function sky(code: number): { sky: Sky; label: string } {
  if (code <= 1) return { sky: "sol", label: code === 0 ? "Despejado" : "Casi despejado" };
  if (code <= 3) return { sky: "nubes", label: code === 2 ? "Parcialmente nublado" : "Nublado" };
  if (code <= 48) return { sky: "niebla", label: "Niebla" };
  if (code <= 57) return { sky: "llovizna", label: "Llovizna" };
  if (code <= 82) return { sky: "lluvia", label: code >= 80 ? "Chaparrones" : "Lluvia" };
  return { sky: "tormenta", label: "Tormenta" };
}

type Forecast = { daily: { time: string[]; weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_probability_max: (number | null)[]; wind_speed_10m_max: (number | null)[]; uv_index_max: (number | null)[] } };
type Marine = { daily?: { time: string[]; wave_height_max: (number | null)[] }; hourly?: { time: string[]; sea_surface_temperature: (number | null)[] } };

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Junta los dos pronósticos en una fila por día. Sin dato del mar, esos campos quedan en null. */
export function merge(f: Forecast, m: Marine | null): DayWeather[] {
  const waves = new Map(m?.daily?.time.map((t, i) => [t, m.daily!.wave_height_max[i]]) ?? []);
  const water = new Map<string, number[]>();
  m?.hourly?.time.forEach((t, i) => {
    const v = m.hourly!.sea_surface_temperature[i];
    if (v == null) return;
    const d = t.slice(0, 10);
    water.set(d, [...(water.get(d) ?? []), v]);
  });
  return f.daily.time.map((day, i) => {
    const w = water.get(day);
    const wave = waves.get(day);
    return {
      day,
      ...sky(f.daily.weather_code[i]),
      tmax: Math.round(f.daily.temperature_2m_max[i]),
      tmin: Math.round(f.daily.temperature_2m_min[i]),
      rain: f.daily.precipitation_probability_max[i] ?? null,
      wind: f.daily.wind_speed_10m_max[i] == null ? null : Math.round(f.daily.wind_speed_10m_max[i]!),
      uv: f.daily.uv_index_max[i] == null ? null : Math.round(f.daily.uv_index_max[i]!),
      wave: wave == null ? null : r1(wave),
      water: w?.length ? Math.round(w.reduce((s, x) => s + x, 0) / w.length) : null,
    };
  });
}

/**
 * Lo que sirve para decidir el día: ¿playa, o mejor cambiar el plan?
 * Umbrales pensados para la costa de Floripa en enero.
 */
export function verdict(w: DayWeather): Verdict {
  const wet = w.sky === "lluvia" || w.sky === "tormenta" || (w.rain ?? 0) >= 60;
  if (w.sky === "tormenta") return { tone: "trilha", text: "Tormenta: mejor un plan bajo techo" };
  if (wet) return { tone: "trilha", text: "Pinta lluvia: buen día para cambiar de fecha la playa" };
  if ((w.wave ?? 0) >= 2) return { tone: "ojo", text: "Mar picado: playas de la bahía o lagoa" };
  if ((w.wind ?? 0) >= 35) return { tone: "ojo", text: "Mucho viento: buscá playa reparada" };
  if (w.tmax >= 24 && (w.rain ?? 0) < 40) return { tone: "playa", text: (w.uv ?? 0) >= 9 ? "Día de playa. UV extremo: protector cada 2 h" : "Día de playa" };
  return { tone: "ojo", text: "Fresco o nublado: bueno para trilha" };
}

export async function fetchClima(fetcher: typeof fetch = fetch): Promise<DayWeather[]> {
  const fUrl = `https://api.open-meteo.com/v1/forecast?latitude=${LAND.lat}&longitude=${LAND.lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,uv_index_max&${TZQ}`;
  const mUrl = `https://marine-api.open-meteo.com/v1/marine?latitude=${SEA.lat}&longitude=${SEA.lon}&daily=wave_height_max&hourly=sea_surface_temperature&${TZQ}`;
  const [f, m] = await Promise.all([
    fetcher(fUrl).then((r) => {
      if (!r.ok) throw new Error(`clima ${r.status}`);
      return r.json() as Promise<Forecast>;
    }),
    // El mar es un extra: si falla, el clima se muestra igual.
    fetcher(mUrl)
      .then((r) => (r.ok ? (r.json() as Promise<Marine>) : null))
      .catch(() => null),
  ]);
  return merge(f, m);
}
