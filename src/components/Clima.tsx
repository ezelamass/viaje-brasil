import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, Droplets, Sun, SunMedium, Thermometer, Waves, Wind, type LucideIcon } from "lucide-react";
import { useClima } from "../data/hooks";
import { verdict, type DayWeather, type Sky } from "../lib/clima";

const ICON: Record<Sky, LucideIcon> = { sol: Sun, nubes: Cloud, niebla: CloudFog, llovizna: CloudDrizzle, lluvia: CloudRain, tormenta: CloudLightning };

export const useDayWeather = (day: string | null | undefined) => {
  const q = useClima();
  return day ? q.data?.find((w) => w.day === day) : undefined;
};

/** Ícono y máxima, para el encabezado de un día. Nada si el día está fuera del pronóstico. */
export function ClimaChip({ day }: { day: string | null | undefined }) {
  const w = useDayWeather(day);
  if (!w) return null;
  const I = ICON[w.sky];
  return (
    <span className={`pill clima ${w.sky}`} title={w.label} aria-label={`${w.label}, máxima ${w.tmax} grados`}>
      <I aria-hidden="true" />
      {w.tmax}°
    </span>
  );
}

/** El día entero: cielo, lluvia, viento, UV, olas y agua, y qué conviene hacer. */
export function ClimaCard({ day, title = "Clima y mar" }: { day: string; title?: string }) {
  const w = useDayWeather(day);
  if (!w) return null;
  return <ClimaBody w={w} title={title} />;
}

function ClimaBody({ w, title }: { w: DayWeather; title: string }) {
  const I = ICON[w.sky];
  const v = verdict(w);
  const facts: [LucideIcon, string, string | null][] = [
    [Droplets, "Lluvia", w.rain == null ? null : `${w.rain}%`],
    [Wind, "Viento", w.wind == null ? null : `${w.wind} km/h`],
    [SunMedium, "UV", w.uv == null ? null : String(w.uv)],
    [Waves, "Olas", w.wave == null ? null : `${String(w.wave).replace(".", ",")} m`],
    [Thermometer, "Agua", w.water == null ? null : `${w.water}°`],
  ];
  return (
    <section className="card clima-card" aria-label={title}>
      <div className="row" style={{ gap: 12 }}>
        <span className={`kic clima-ic ${w.sky}`} aria-hidden="true">
          <I size={22} />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="label">{title}</div>
          <div style={{ fontWeight: 700 }}>{w.label}</div>
        </div>
        <div className="hd" style={{ fontSize: 26, whiteSpace: "nowrap" }}>
          {w.tmax}°<span className="mut" style={{ fontSize: 16 }}> / {w.tmin}°</span>
        </div>
      </div>
      <dl className="clima-facts">
        {facts
          .filter(([, , val]) => val != null)
          .map(([F, k, val]) => (
            <div key={k}>
              <dt>
                <F size={14} aria-hidden="true" />
                {k}
              </dt>
              <dd>{val}</dd>
            </div>
          ))}
      </dl>
      <div className={`verdict ${v.tone}`}>{v.text}</div>
    </section>
  );
}
