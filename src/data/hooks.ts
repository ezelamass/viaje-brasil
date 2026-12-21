// Lectura y escritura. Sin Realtime: cada consulta se refresca cada 15 s con
// la app visible y al volver a abrirla (brief §3). La caché se persiste en
// localStorage, así que sin señal la app muestra lo último que vio.
import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { db, unwrap } from "./supabase";
import type { Expense, Info, Meal, Plan, Point, ShopItem, Trip, TripDay, VoteResult, VoteStatus, Win } from "./types";
import { fetchRate } from "../lib/rate";

export const K = {
  trip: ["trip"],
  days: ["days"],
  plans: ["plans"],
  expenses: ["expenses"],
  meals: ["meals"],
  shopping: ["shopping"],
  points: ["points"],
  voteStatus: ["voteStatus"],
  voteResults: ["voteResults"],
  rate: ["rate"],
  photos: ["photos"],
  info: ["info"],
  wins: ["wins"],
  folders: ["folders"],
} as const;

const num = (v: unknown) => (v == null ? null : Number(v));

/** Fotos de perfil (data URL). Cambian casi nunca: no entran en el refresco de 15 s. */
export const usePhotos = () =>
  useQuery({
    queryKey: K.photos,
    queryFn: async () => {
      const rows = await unwrap<{ id: string; photo: string }[]>(db.from("members").select("id,photo").not("photo", "is", null));
      return Object.fromEntries(rows.map((r) => [r.id, r.photo])) as Record<string, string>;
    },
    staleTime: 6 * 60 * 60_000,
    refetchInterval: false,
  });

/** Carpeta de Drive de cada uno para subir las fotos del viaje. El link vive solo en la base, no en el repo. */
export const useFolders = () =>
  useQuery({
    queryKey: K.folders,
    queryFn: async () => {
      const rows = await unwrap<{ id: string; photos_url: string }[]>(db.from("members").select("id,photos_url").not("photos_url", "is", null));
      return Object.fromEntries(rows.map((r) => [r.id, r.photos_url])) as Record<string, string>;
    },
    staleTime: 6 * 60 * 60_000,
    refetchInterval: false,
  });

/** Datos clave de la previa. Se cargan desde la base, la app solo los lee. */
export const useInfo = () =>
  useQuery({
    queryKey: K.info,
    queryFn: () => unwrap<Info[]>(db.from("info").select("id,sort,icon,title,body").order("sort").order("id")),
    refetchInterval: 5 * 60_000,
  });

export const useTrip = () =>
  useQuery({
    queryKey: K.trip,
    queryFn: async () => {
      const t = await unwrap<Trip>(db.from("trip").select("name,start_date,end_date,votes_reveal_at,ars_per_brl,chat_url,departs_at,prize").eq("id", 1).single());
      return { ...t, ars_per_brl: num(t.ars_per_brl) };
    },
  });

export const useDays = () =>
  useQuery({ queryKey: K.days, queryFn: () => unwrap<TripDay[]>(db.from("trip_days").select("block,day").order("block")) });

export const usePlans = () =>
  useQuery({
    queryKey: K.plans,
    queryFn: () => unwrap<Plan[]>(db.from("itinerary").select("*").is("deleted_at", null).order("created_at")),
  });

export const useExpenses = () =>
  useQuery({
    queryKey: K.expenses,
    queryFn: async () => {
      const rows = await unwrap<Expense[]>(db.from("expenses").select("*").is("deleted_at", null).order("spent_on", { ascending: false }).order("created_at", { ascending: false }));
      return rows.map((e) => ({ ...e, amount_cents: Number(e.amount_cents), amount_brl_cents: Number(e.amount_brl_cents), ars_per_brl: num(e.ars_per_brl) }));
    },
  });

export const useMeals = () => useQuery({ queryKey: K.meals, queryFn: () => unwrap<Meal[]>(db.from("meals").select("*").order("day")) });

export const useShopping = () =>
  useQuery({ queryKey: K.shopping, queryFn: () => unwrap<ShopItem[]>(db.from("shopping").select("*").is("deleted_at", null).order("created_at")) });

export const usePoints = () =>
  useQuery({ queryKey: K.points, queryFn: () => unwrap<Point[]>(db.from("points").select("*").is("deleted_at", null).order("created_at")) });

export const useWins = () =>
  useQuery({ queryKey: K.wins, queryFn: () => unwrap<Win[]>(db.from("wins").select("*").is("deleted_at", null).order("created_at", { ascending: false })) });

export const useVoteStatus = () => useQuery({ queryKey: K.voteStatus, queryFn: () => unwrap<VoteStatus[]>(db.rpc("vote_status")) });

export const useVoteResults = () =>
  useQuery({
    queryKey: K.voteResults,
    queryFn: async () => (await unwrap<VoteResult[]>(db.rpc("vote_results"))).map((r) => ({ ...r, average: Number(r.average), votes: Number(r.votes) })),
  });

/** Cotización en vivo; si no hay señal, la última guardada en la base. */
export function useRate() {
  const trip = useTrip();
  const q = useQuery({ queryKey: K.rate, queryFn: fetchRate, staleTime: 10 * 60_000, refetchInterval: 10 * 60_000 });
  // La caché persiste 7 días: una cotización de hace días no es "en vivo". Pasada 1 h sin poder
  // refrescarla, manda la última que quedó en la base (y esa vieja nunca se escribe encima).
  const live = q.data && Date.now() - q.dataUpdatedAt < 60 * 60_000 ? q.data : null;
  const arsPerBrl = live?.arsPerBrl ?? trip.data?.ars_per_brl ?? null;
  return { arsPerBrl, live, fromCache: !live };
}

/** Deja en la base la última cotización vista, para el que abra sin señal. */
export async function storeRate(arsPerBrl: number) {
  await unwrap(db.from("trip").update({ ars_per_brl: arsPerBrl }).eq("id", 1));
}

// ---------- Escritura ----------

/**
 * Mutación con actualización optimista sobre una lista en caché. Si falla,
 * se deshace el cambio local y el error vuelve a quien llamó: el formulario
 * decide qué mostrar y no se cierra (brief §6.3).
 */
function useListMutation<T extends { id: string }, V>(key: QueryKey, run: (v: V) => Promise<unknown>, apply: (list: T[], v: V) => T[]) {
  const qc = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: (v: V) => {
      // Sin señal falla al toque: el formulario muestra el error y "Reintentar" en vez de quedarse girando.
      if (!navigator.onLine) return Promise.reject(new TypeError("Failed to fetch: offline"));
      return run(v);
    },
    // onSettled no devuelve la promesa: sin señal el refetch queda pausado hasta que vuelve la red
    // y, si se esperara, el error nunca le llegaría al formulario.
    onMutate: async (v: V) => {
      // No se espera: una consulta pausada por falta de señal no termina de cancelarse hasta que vuelve la red,
      // y eso dejaba la mutación colgada en onMutate. onSettled invalida igual.
      void qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<T[]>(key);
      if (prev) qc.setQueryData<T[]>(key, apply(prev, v));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(key, ctx.prev);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: key });
    },
  });
}

const upsertLocal = <T extends { id: string }>(list: T[], row: T) => (list.some((x) => x.id === row.id) ? list.map((x) => (x.id === row.id ? { ...x, ...row } : x)) : [row, ...list]);

export type ExpenseInput = Omit<Expense, "created_at" | "deleted_at" | "amount_brl_cents"> & { amount_brl_cents: number };

/** Alta o edición de un gasto. Upsert por `id` generado en el celular: tocar Guardar dos veces, o reintentar, no duplica. */
export const useSaveExpense = () =>
  useListMutation<Expense, ExpenseInput>(
    K.expenses,
    async ({ amount_brl_cents: _local, ...row }) => {
      void _local;
      await unwrap(db.from("expenses").upsert(row, { onConflict: "id" }));
    },
    (list, v) => upsertLocal(list, { ...v, created_at: new Date().toISOString(), deleted_at: null } as Expense),
  );

export const useDeleteExpense = () =>
  useListMutation<Expense, { id: string; restore?: boolean }>(
    K.expenses,
    ({ id, restore }) => unwrap(db.from("expenses").update({ deleted_at: restore ? null : new Date().toISOString() }).eq("id", id)),
    (list, v) => (v.restore ? list : list.filter((x) => x.id !== v.id)),
  );

export type PlanInput = Omit<Plan, "created_at" | "deleted_at">;
export const useSavePlan = () =>
  useListMutation<Plan, PlanInput>(
    K.plans,
    (row) => unwrap(db.from("itinerary").upsert(row, { onConflict: "id" })),
    (list, v) => upsertLocal(list, { created_at: new Date().toISOString(), deleted_at: null, ...list.find((x) => x.id === v.id), ...v } as Plan),
  );

export const useDeletePlan = () =>
  useListMutation<Plan, { id: string; restore?: boolean }>(
    K.plans,
    ({ id, restore }) => unwrap(db.from("itinerary").update({ deleted_at: restore ? null : new Date().toISOString() }).eq("id", id)),
    (list, v) => (v.restore ? list : list.filter((x) => x.id !== v.id)),
  );

export function useSwapDays() {
  const qc = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: ({ a, b }: { a: number; b: number }) => unwrap(db.rpc("swap_days", { p_a: a, p_b: b })),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: K.days });
    },
  });
}

export const useSaveMeal = () =>
  useListMutation<Meal, Meal>(
    K.meals,
    (m) => unwrap(db.from("meals").upsert({ day: m.day, slot: m.slot, team_id: m.team_id, dish: m.dish }, { onConflict: "day,slot" })),
    (list, v) => {
      const i = list.findIndex((x) => x.day === v.day && x.slot === v.slot);
      return i >= 0 ? list.map((x, j) => (j === i ? { ...x, team_id: v.team_id, dish: v.dish } : x)) : [...list, v];
    },
  );

export const useSaveShop = () =>
  useListMutation<ShopItem, Pick<ShopItem, "id" | "name" | "category" | "qty" | "checked_by">>(
    K.shopping,
    (row) => unwrap(db.from("shopping").upsert(row, { onConflict: "id" })),
    (list, v) => (list.some((x) => x.id === v.id) ? list.map((x) => (x.id === v.id ? { ...x, ...v } : x)) : [...list, { ...v, created_at: new Date().toISOString(), deleted_at: null }]),
  );

export const useDeleteShop = () =>
  useListMutation<ShopItem, { id: string; restore?: boolean }>(
    K.shopping,
    ({ id, restore }) => unwrap(db.from("shopping").update({ deleted_at: restore ? null : new Date().toISOString() }).eq("id", id)),
    (list, v) => (v.restore ? list : list.filter((x) => x.id !== v.id)),
  );

export const useAddPoints = () =>
  useListMutation<Point, Omit<Point, "created_at" | "deleted_at">>(
    K.points,
    // Los puntos son solo-alta (no hay GRANT de update sobre el monto). Si el alta llegó pero el celular
    // vio un timeout, el reintento con el mismo id choca la clave: eso es "ya estaba guardado", no un error.
    async (row) => {
      const { error } = await db.from("points").insert(row);
      if (error && error.code !== "23505") throw new Error(error.message);
    },
    (list, v) => [...list, { ...v, created_at: new Date().toISOString(), deleted_at: null }],
  );

export const useDeletePoints = () =>
  useListMutation<Point, { id: string }>(
    K.points,
    ({ id }) => unwrap(db.from("points").update({ deleted_at: new Date().toISOString() }).eq("id", id)),
    (list, v) => list.filter((x) => x.id !== v.id),
  );

export type WinInput = Omit<Win, "created_at" | "deleted_at">;

/** Registra los ganadores de una partida (una fila por ganador). Ids del celular: reintentar no duplica. */
export const useAddWins = () =>
  useListMutation<Win, WinInput[]>(
    K.wins,
    async (rows) => {
      const { error } = await db.from("wins").upsert(rows, { onConflict: "id", ignoreDuplicates: true });
      if (error) throw new Error(error.message);
    },
    (list, v) => [...v.map((w) => ({ ...w, created_at: new Date().toISOString(), deleted_at: null })), ...list.filter((x) => !v.some((w) => w.id === x.id))],
  );

export const useDeleteWins = () =>
  useListMutation<Win, { ids: string[] }>(
    K.wins,
    ({ ids }) => unwrap(db.from("wins").update({ deleted_at: new Date().toISOString() }).in("id", ids)),
    (list, v) => list.filter((x) => !v.ids.includes(x.id)),
  );

export function useCastVote() {
  const qc = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: (v: { meal: string; voter: string; taste: number; presentation: number; cleanliness: number }) =>
      unwrap(db.rpc("cast_vote", { p_meal: v.meal, p_voter: v.voter, p_taste: v.taste, p_presentation: v.presentation, p_cleanliness: v.cleanliness })),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: K.voteStatus });
    },
  });
}

/** Mensaje corto para un error de guardado. */
export function errorText(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  if (!navigator.onLine || /fetch|network|Load failed|abort|timeout/i.test(m)) return "Sin señal. No se guardó.";
  if (/equipo_propio/.test(m)) return "No podés votar a tu equipo.";
  if (/votacion_cerrada/.test(m)) return "La votación ya cerró.";
  if (/plato_con_votos/.test(m)) return "Ya tiene votos: el equipo no se puede cambiar.";
  return "No se guardó. Probá de nuevo.";
}
