import { describe, expect, it } from "vitest";
import { merge, sky, verdict, type DayWeather } from "./clima";

const base: DayWeather = { day: "2027-01-04", sky: "sol", label: "Despejado", tmax: 29, tmin: 22, rain: 10, wind: 15, uv: 8, wave: 1, water: 22 };

describe("clima", () => {
  it("traduce el código WMO", () => {
    expect(sky(0).sky).toBe("sol");
    expect(sky(3).sky).toBe("nubes");
    expect(sky(61).sky).toBe("lluvia");
    expect(sky(95).sky).toBe("tormenta");
  });

  it("junta clima y mar por día, y promedia la temperatura del agua", () => {
    const f = { daily: { time: ["2027-01-04", "2027-01-05"], weather_code: [0, 61], temperature_2m_max: [28.6, 24.2], temperature_2m_min: [21.4, 20], precipitation_probability_max: [5, 80], wind_speed_10m_max: [12.4, 30], uv_index_max: [9.6, 3] } };
    const m = { daily: { time: ["2027-01-04"], wave_height_max: [1.24] }, hourly: { time: ["2027-01-04T00:00", "2027-01-04T12:00", "2027-01-05T00:00"], sea_surface_temperature: [21, 23, null] } };
    const [a, b] = merge(f, m);
    expect(a).toMatchObject({ tmax: 29, tmin: 21, wave: 1.2, water: 22, uv: 10 });
    // Más allá de lo que cubre el pronóstico del mar: sin dato, no un cero inventado.
    expect(b).toMatchObject({ sky: "lluvia", wave: null, water: null });
  });

  it("sin el pronóstico del mar, el clima se muestra igual", () => {
    const f = { daily: { time: ["2027-01-04"], weather_code: [1], temperature_2m_max: [27], temperature_2m_min: [20], precipitation_probability_max: [null], wind_speed_10m_max: [null], uv_index_max: [null] } };
    expect(merge(f, null)[0]).toMatchObject({ wave: null, water: null, rain: null });
  });

  it("recomienda según lo que cambia el plan", () => {
    expect(verdict(base).tone).toBe("playa");
    expect(verdict({ ...base, uv: 11 }).text).toMatch(/UV/);
    expect(verdict({ ...base, rain: 70 }).tone).toBe("trilha");
    expect(verdict({ ...base, wave: 2.4 }).text).toMatch(/picado/);
    expect(verdict({ ...base, tmax: 21, sky: "nubes" }).tone).toBe("ojo");
  });
});
