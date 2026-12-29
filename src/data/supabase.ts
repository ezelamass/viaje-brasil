import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

// Clave publicable de Chess, a la vista en el navegador a propósito: todo lo
// que se puede hacer con ella está acotado por los permisos del esquema
// `viaje` (ver db/viaje.sql). Sin sesión: la app no usa Supabase Auth.
// Sin señal o con señal mala, cortar: el formulario muestra el error y "Reintentar" en vez de quedarse girando.
// 12 s para lo liviano; una foto pesa ~350 KB y con señal de playa tarda más: 1 s extra cada 6 KB, hasta 75 s.
export const espera = (bytes: number, bajaFoto: boolean) => (bajaFoto ? 45_000 : Math.min(75_000, 12_000 + Math.round(bytes / 6)));
// Modo prueba (`?hoy=` en la URL): se mira todo, no se guarda nada. Una foto o un gasto
// cargado con la fecha simulada quedaría en la base real (ej.: el desafío del 3 de enero ya
// «cumplido» antes de viajar), así que toda escritura se corta acá, en un solo lugar.
const enPrueba = () => new URLSearchParams(window.location.search).has("hoy");
const fetchWithTimeout: typeof fetch = (input, init) => {
  const method = (init?.method ?? "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD" && enPrueba()) return Promise.reject(new Error("modo_prueba"));
  if (!navigator.onLine) return Promise.reject(new TypeError("Failed to fetch: offline"));
  return fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(espera(typeof init?.body === "string" ? init.body.length : 0, /select=[^&]*photo/.test(String(input)))) });
};

export const db = createClient(url, key, {
  db: { schema: "viaje" },
  global: { fetch: fetchWithTimeout },
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

/** Convierte el {data, error} de supabase-js en un valor o una excepción, que es lo que espera TanStack Query. */
export async function unwrap<T>(p: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  return data as T;
}
