import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

// Clave publicable de Chess, a la vista en el navegador a propósito: todo lo
// que se puede hacer con ella está acotado por los permisos del esquema
// `viaje` (ver db/viaje.sql). Sin sesión: la app no usa Supabase Auth.
// Sin señal o con señal mala, cortar a los 12 s: el formulario muestra el
// error y "Reintentar" en vez de quedarse girando.
const fetchWithTimeout: typeof fetch = (input, init) => {
  if (!navigator.onLine) return Promise.reject(new TypeError("Failed to fetch: offline"));
  return fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(12_000) });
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
