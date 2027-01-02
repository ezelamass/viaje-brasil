// Lectura y escritura. Sin Realtime: cada consulta se refresca cada 15 s con
// la app visible y al volver a abrirla (brief §3). La caché se persiste en
// localStorage, así que sin señal la app muestra lo último que vio.
import { useEffect, useMemo } from "react";
import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { db, unwrap } from "./supabase";
import type { Casa, CasaFoto, Comentario, Historia, PlanFoto, Expense, Info, Meal, Pago, Plan, Point, ShopItem, Trip, TripDay, VoteResult, VoteStatus, Win } from "./types";
import { fetchRate } from "../lib/rate";
import { fetchClima } from "../lib/clima";
import type { Premio } from "../lib/premios";
import { cuentas, enPesos } from "../lib/balances";
import { todayISO } from "../lib/days";
import { MEMBER_IDS } from "./roster";
import { type RetoRow } from "../lib/retos";
import { celu, masNueva, type Color, type Partida } from "../lib/codigo";
import { masNuevaRonda, ponerEnHora, type Juego, type Ronda } from "../lib/rondas";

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
  rate: ["cotizacion"],
  photos: ["photos", 2], // subir el número cuando cambian fotos: los celus las bajan de nuevo
  info: ["info"],
  wins: ["wins"],
  premios: ["premios"],
  pagos: ["pagos"],
  folders: ["folders"],
  retos: ["retos"],
  clima: ["clima"],
  casa: ["casa"],
  casaFotos: ["casaFotos"],
  planFotos: ["planFotos"],
  historias: ["historias"],
} as const;

/** Prefijo de las fotos grandes de los desafíos: NO se guardan en localStorage (no entran). */
export const RETO_FOTO = "retoFoto";
const CASA_THUMBS = "casaThumbs";
const CASA_FOTO = "casaFoto";
const IMG = "img";
const CHAT = "historiaChat";
const VISTAS = "historiaVistas";
const CODIGO = "codigo";
const RONDA = "ronda";
/** Consultas que no se persisten: localStorage tiene ~5 MB para todo. */
export const PESADAS: readonly unknown[] = [RETO_FOTO, CASA_THUMBS, CASA_FOTO, IMG, CHAT, VISTAS, CODIGO, RONDA];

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
      const t = await unwrap<Trip>(db.from("trip").select("name,start_date,end_date,votes_reveal_at,ars_per_brl,chat_url,departs_at,prize,gastos_cierran,gastos_cerrados_at,gastos_reabiertos_at").eq("id", 1).single());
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

export const usePremios = () =>
  useQuery({ queryKey: K.premios, queryFn: () => unwrap<Premio[]>(db.from("premios").select("*").is("deleted_at", null).order("created_at", { ascending: false })) });

/** Cada cierre y cada reapertura es otra lista: la de antes no sirve, y así se sabe si la nueva ya bajó. */
export const usePagos = () => {
  const trip = useTrip().data;
  return useQuery({
    queryKey: [...K.pagos, trip?.gastos_cerrados_at ?? trip?.gastos_reabiertos_at ?? ""],
    enabled: !!trip,
    queryFn: async () => (await unwrap<Pago[]>(db.from("pagos").select("id,de,para,ars,pagado_at,pagado_por,con_comprobante").is("deleted_at", null).order("ars", { ascending: false }).order("id"))).map((p) => ({ ...p, ars: Number(p.ars) })),
  });
};

/**
 * Las cuentas del viaje para mostrar. Mientras están abiertas, los pesos son una estimación con la
 * cotización de hoy; al cerrar, valen los pagos que calculó la base (viaje.cerrar_gastos).
 */
export function useCuentas() {
  const trip = useTrip().data;
  const gastos = useExpenses().data;
  const premios = usePremios().data;
  const pagos = usePagos().data;
  const { arsPerBrl } = useRate();
  const cerrado = !!trip?.gastos_cerrados_at;
  const c = useMemo(() => cuentas(gastos ?? [], premios ?? [], MEMBER_IDS, arsPerBrl), [gastos, premios, arsPerBrl]);
  const pesos = useMemo(() => {
    const hechos = (pagos ?? []).filter((p) => p.pagado_at);
    if (!cerrado) return c.exacto && enPesos(c.exacto, hechos);
    // Cerrado: lo que falta transferir es lo que dicen los pagos, no se recalcula en cada celular.
    const b: Record<string, number> = Object.fromEntries(MEMBER_IDS.map((id) => [id, 0]));
    for (const p of pagos ?? []) if (!p.pagado_at) { b[p.de] -= p.ars; b[p.para] += p.ars; }
    return b;
  }, [cerrado, c, pagos]);
  // Recién cerrado, este celular todavía puede no haber bajado los pagos: que no parezca que nadie debe nada.
  const esperando = cerrado && !pagos;
  return { ...c, pesos: esperando ? null : pesos, esperando, cerrado, cierran: trip?.gastos_cierran ?? null, reabierto: !cerrado && !!trip?.gastos_reabiertos_at, pagos: pagos ?? [], premios: premios ?? [] };
}

export const useVoteStatus = () => useQuery({ queryKey: K.voteStatus, queryFn: () => unwrap<VoteStatus[]>(db.rpc("vote_status")) });

export const useVoteResults = () =>
  useQuery({
    queryKey: K.voteResults,
    queryFn: async () => (await unwrap<VoteResult[]>(db.rpc("vote_results"))).map((r) => ({ ...r, average: Number(r.average), votes: Number(r.votes) })),
  });

/** Cotización en vivo; si no hay señal, la última guardada en la base. */
export function useRate() {
  const trip = useTrip();
  // Queda fija en cada gasto que se carga: nunca tiene más de 2 minutos.
  const q = useQuery({ queryKey: K.rate, queryFn: fetchRate, staleTime: 60_000, refetchInterval: 2 * 60_000 });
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

/** Pronóstico de clima y mar. Cambia unas veces por día: con pedirlo cada hora alcanza. */
export const useClima = () =>
  useQuery({ queryKey: K.clima, queryFn: () => fetchClima(), staleTime: 60 * 60_000, refetchInterval: 60 * 60_000 });

/** Desafíos cumplidos, con miniatura. La foto grande se pide aparte, al abrirla. */
export const useRetos = () =>
  useQuery({
    queryKey: K.retos,
    queryFn: () => unwrap<RetoRow[]>(db.from("retos").select("id,day,member,partner,slug,thumb,created_at,deleted_at").is("deleted_at", null).order("created_at", { ascending: false })),
  });

export const useRetoFoto = (id: string | null) =>
  useQuery({
    queryKey: [RETO_FOTO, id],
    enabled: !!id,
    queryFn: async () => (await unwrap<{ photo: string }>(db.from("retos").select("photo").eq("id", id!).single())).photo,
    staleTime: Infinity,
    refetchInterval: false,
    gcTime: 10 * 60_000,
  });

// ---------- Fotos de planes e historias ----------
// Las listas viajan sin imágenes (se refrescan cada 15 s); cada imagen se baja una sola vez.

type ImgTabla = "plan_fotos" | "historias";
const imagen = (tabla: ImgTabla, col: "photo" | "thumb", id: string | null | undefined) => ({
  queryKey: [IMG, tabla, col, id],
  queryFn: async () => {
    const r = await unwrap<Record<string, string | null> | null>(db.from(tabla).select(col).eq("id", id!).is("deleted_at", null).maybeSingle() as never);
    return r?.[col] ?? null;
  },
  staleTime: Infinity,
  refetchInterval: false as const,
  gcTime: 30 * 60_000,
});
export const useImagen = (tabla: ImgTabla, col: "photo" | "thumb", id: string | null | undefined) => useQuery({ ...imagen(tabla, col, id), enabled: !!id });
/** Baja antes las que siguen, para que pasar sea instantáneo. */
export function usePrecarga(tabla: ImgTabla, ids: string[]) {
  const qc = useQueryClient();
  const k = ids.join();
  useEffect(() => {
    for (const id of k ? k.split(",") : []) void qc.prefetchQuery(imagen(tabla, "photo", id));
  }, [k, tabla, qc]);
}

export const usePlanFotos = () =>
  useQuery({ queryKey: K.planFotos, queryFn: () => unwrap<PlanFoto[]>(db.from("plan_fotos").select("id,plan_id").is("deleted_at", null).order("created_at")) });

export type FotoNueva = { id: string; photo: string; thumb: string };
/** Guarda las fotos nuevas de un plan y da de baja las que se sacaron. Reintentar no duplica (ids del celular). */
export function useGuardarPlanFotos() {
  const qc = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: async (v: { planId: string; member: string | null; nuevas: FotoNueva[]; sacadas: string[] }) => {
      // De a una: con señal de playa, varias subidas juntas se cortan todas.
      for (const f of v.nuevas) {
        await unwrap(db.from("plan_fotos").upsert({ ...f, plan_id: v.planId, member: v.member }, { onConflict: "id", ignoreDuplicates: true }));
        qc.setQueryData(imagen("plan_fotos", "photo", f.id).queryKey, f.photo);
        qc.setQueryData(imagen("plan_fotos", "thumb", f.id).queryKey, f.thumb);
      }
      if (v.sacadas.length) await unwrap(db.from("plan_fotos").update({ deleted_at: new Date().toISOString() }).in("id", v.sacadas));
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: K.planFotos }); // sin esperar: ver useListMutation
    },
  });
}

const DIA_MS = 24 * 60 * 60_000;
export const useHistorias = () =>
  useQuery({
    queryKey: K.historias,
    queryFn: async () => {
      const desde = new Date(Date.now() - DIA_MS).toISOString();
      const base = () => db.from("historias").select("id,member,caption,caption_x,caption_y,caption_font,caption_bg,reply_to,created_at").is("deleted_at", null).gte("created_at", desde).order("created_at");
      type Fila = Omit<Historia, "con_foto">;
      const [con, sin] = await Promise.all([unwrap<Fila[]>(base().not("photo", "is", null)), unwrap<Fila[]>(base().is("photo", null))]);
      return [...con.map((r) => ({ ...r, con_foto: true })), ...sin.map((r) => ({ ...r, con_foto: false }))].sort((a, b) => a.created_at.localeCompare(b.created_at));
    },
  });

/** La historia original de una respuesta: puede tener más de 24 h, por eso va aparte. */
export const useHistoriaOriginal = (id: string | null) =>
  useQuery({
    queryKey: [IMG, "original", id],
    enabled: !!id,
    queryFn: () => unwrap<{ id: string; member: string; caption: string | null; photo: string | null } | null>(db.from("historias").select("id,member,caption,photo").eq("id", id!).is("deleted_at", null).maybeSingle()),
    staleTime: Infinity,
    refetchInterval: false,
  });

export type HistoriaInput = { id: string; member: string; photo: string | null; caption: string | null; caption_x: number | null; caption_y: number | null; caption_font: number | null; caption_bg: boolean; reply_to: string | null };
export function useSubirHistoria() {
  const qc = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: (v: HistoriaInput) => unwrap(db.from("historias").upsert(v, { onConflict: "id", ignoreDuplicates: true })),
    onSuccess: (_d, { photo, ...v }) => {
      qc.setQueryData(imagen("historias", "photo", v.id).queryKey, photo);
      qc.setQueryData<Historia[]>(K.historias, (l) => [...(l ?? []).filter((x) => x.id !== v.id), { ...v, con_foto: !!photo, created_at: new Date().toISOString() }]);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: K.historias }); // sin esperar: ver useListMutation
    },
  });
}
export function useBorrarHistoria() {
  const qc = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: (v: { id: string; restore?: boolean }) => unwrap(db.from("historias").update({ deleted_at: v.restore ? null : new Date().toISOString() }).eq("id", v.id)),
    onSuccess: (_d, v) => {
      if (!v.restore) qc.setQueryData<Historia[]>(K.historias, (l) => (l ?? []).filter((x) => x.id !== v.id));
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: K.historias }); // sin esperar: ver useListMutation
    },
  });
}

export const useComentarios = (historia: string, cada = 15_000) =>
  useQuery({
    queryKey: [CHAT, historia],
    queryFn: () => unwrap<Comentario[]>(db.from("historia_comentarios").select("id,historia,member,texto,created_at").eq("historia", historia).is("deleted_at", null).order("created_at")),
    refetchInterval: cada,
  });
export function useComentar() {
  const qc = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: (v: Omit<Comentario, "created_at">) => unwrap(db.from("historia_comentarios").upsert(v, { onConflict: "id", ignoreDuplicates: true })),
    onSuccess: (_d, v) => {
      qc.setQueryData<Comentario[]>([CHAT, v.historia], (l) => [...(l ?? []).filter((x) => x.id !== v.id), { ...v, created_at: new Date().toISOString() }]);
    },
    onSettled: (_d, _e, v) => {
      void qc.invalidateQueries({ queryKey: [CHAT, v.historia] });
    },
  });
}
export function useBorrarComentario() {
  const qc = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: (v: { id: string; historia: string; restore?: boolean }) => unwrap(db.from("historia_comentarios").update({ deleted_at: v.restore ? null : new Date().toISOString() }).eq("id", v.id)),
    onSuccess: (_d, v) => {
      if (!v.restore) qc.setQueryData<Comentario[]>([CHAT, v.historia], (l) => (l ?? []).filter((x) => x.id !== v.id));
    },
    onSettled: (_d, _e, v) => {
      void qc.invalidateQueries({ queryKey: [CHAT, v.historia] });
    },
  });
}

/** Quién vio una historia, en orden. Solo se pide para las propias. */
export const useVistasDe = (historia: string | null) =>
  useQuery({
    queryKey: [VISTAS, historia],
    enabled: !!historia,
    queryFn: () => unwrap<{ member: string; at: string }[]>(db.from("historia_vistas").select("member,at").eq("historia", historia!).order("at")),
  });
const yaVistas = new Set<string>();
/** Anota que la viste. Si falla, se reintenta la próxima vez que la abras. */
export function anotarVista(historia: string, member: string) {
  const k = `${historia}/${member}`;
  if (yaVistas.has(k)) return;
  yaVistas.add(k);
  unwrap(db.from("historia_vistas").upsert({ historia, member }, { onConflict: "historia,member", ignoreDuplicates: true })).catch(() => yaVistas.delete(k));
}

// ---------- La casa (previa) ----------

const QUIETA = { staleTime: 60 * 60_000, refetchInterval: false } as const;

export const useCasa = () =>
  useQuery({ queryKey: K.casa, queryFn: async () => (await unwrap<{ data: Casa }>(db.from("casa").select("data").eq("id", 1).single())).data, ...QUIETA });

/** Lista de fotos sin las imágenes: alcanza para armar la grilla con las medidas justas. */
export const useCasaFotos = () =>
  useQuery({ queryKey: K.casaFotos, queryFn: () => unwrap<CasaFoto[]>(db.from("casa_fotos").select("id,room,w,h").order("sort")), ...QUIETA });

/** Miniaturas de un ambiente, recién cuando está por verse. */
export const useCasaThumbs = (ids: number[], on: boolean) =>
  useQuery({
    queryKey: [CASA_THUMBS, ids.join()],
    enabled: on && ids.length > 0,
    queryFn: async () => {
      const rows = await unwrap<{ id: number; thumb: string }[]>(db.from("casa_fotos").select("id,thumb").in("id", ids));
      return Object.fromEntries(rows.map((r) => [r.id, r.thumb])) as Record<number, string>;
    },
    staleTime: Infinity,
    refetchInterval: false,
  });

const casaFoto = (id: number | undefined) => ({
  queryKey: [CASA_FOTO, id],
  queryFn: async () => (await unwrap<{ photo: string }>(db.from("casa_fotos").select("photo").eq("id", id!).single())).photo,
  staleTime: Infinity,
  refetchInterval: false as const,
  gcTime: 10 * 60_000,
});
export const useCasaFoto = (id: number | undefined) => useQuery({ ...casaFoto(id), enabled: id != null });
/** Deja lista la foto de al lado, así pasar es instantáneo. */
export function usePrecargaCasa(ids: (number | undefined)[]) {
  const qc = useQueryClient();
  const k = ids.join();
  useEffect(() => {
    for (const id of ids) if (id != null) void qc.prefetchQuery(casaFoto(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k, qc]);
}

export type RetoInput = { id: string; day: string; member: string; partner: string; slug: string; photo: string; thumb: string };

/**
 * Cumple el desafío de la dupla: la foto, y los puntos a los dos en la tabla individual.
 * Ids del celular: reintentar no duplica. Si la dupla ya lo había cumplido (la subió el otro
 * mientras tanto), el índice único lo rechaza y no se suman puntos.
 */
export function useCompleteReto() {
  const qc = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: async (v: RetoInput) => {
      if (!navigator.onLine) throw new TypeError("Failed to fetch: offline");
      const { error } = await db.from("retos").upsert({ id: v.id, day: v.day, member: v.member, partner: v.partner, slug: v.slug, photo: v.photo, thumb: v.thumb }, { onConflict: "id", ignoreDuplicates: true });
      if (error) throw new Error(error.code === "23505" ? "reto_cumplido" : error.message);
    },
    onSuccess: (_d, v) => {
      qc.setQueryData<RetoRow[]>(K.retos, (l) => [{ id: v.id, day: v.day, member: v.member, partner: v.partner, slug: v.slug, thumb: v.thumb, created_at: new Date().toISOString(), deleted_at: null }, ...(l ?? []).filter((x) => x.id !== v.id)]);
      qc.setQueryData([RETO_FOTO, v.id], v.photo);
      qc.setQueryData(imagen("historias", "photo", v.id).queryKey, v.photo);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: K.retos });
      void qc.invalidateQueries({ queryKey: K.wins });
      void qc.invalidateQueries({ queryKey: K.historias }); // la base suma los puntos y sube la historia sola (db/viaje-retos-historia.sql)
    },
  });
}

/** "Deshacer": baja lógica de la foto. La base saca también los puntos de los dos y la historia. */
export function useUndoReto() {
  const qc = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: (v: { id: string }) => unwrap(db.from("retos").update({ deleted_at: new Date().toISOString() }).eq("id", v.id)),
    onMutate: (v) => {
      qc.setQueryData<RetoRow[]>(K.retos, (l) => (l ?? []).filter((x) => x.id !== v.id));
      qc.setQueryData<Historia[]>(K.historias, (l) => (l ?? []).filter((x) => x.id !== v.id));
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: K.retos });
      void qc.invalidateQueries({ queryKey: K.wins });
      void qc.invalidateQueries({ queryKey: K.historias }); // la base suma los puntos y sube la historia sola (db/viaje-retos-historia.sql)
    },
  });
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

// ---------- Código secreto ----------

/** La partida en curso, o la recién terminada. Nunca trae el mapa. `cada`: rápido solo con el juego abierto. */
export const useCodigo = (cada = 15_000) => {
  const qc = useQueryClient();
  return useQuery({
    queryKey: [CODIGO],
    queryFn: async () => masNueva(await unwrap<Partida | null>(db.rpc("cs_ver", {}, { get: true })), qc.getQueryData<Partida | null>([CODIGO])),
    refetchInterval: cada,
    staleTime: 1000,
  });
};
/** Toda jugada pasa por una función de la base, que contesta cómo quedó la partida. */
export function useJugar() {
  const qc = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: ({ f, ...a }: { f: "crear" | "presente" | "empezar" | "pista" | "senalar" | "abrir" | "pasar" | "terminar" } & Record<string, unknown>) => unwrap<Partida | null>(db.rpc(`cs_${f}`, a)),
    // La consulta que ya salió trae lo de antes de esta jugada: no se la espera.
    onMutate: () => qc.cancelQueries({ queryKey: [CODIGO] }),
    onSuccess: async (p) => {
      await qc.cancelQueries({ queryKey: [CODIGO] });
      qc.setQueryData<Partida | null>([CODIGO], (v) => masNueva(p, v));
      if (p?.estado === "fin") void qc.invalidateQueries({ queryKey: K.wins });
    },
    onError: () => void qc.invalidateQueries({ queryKey: [CODIGO] }),
  });
}
/** El mapa, solo si este celular es el del líder. No se guarda: se pide cada vez que hace falta. */
export const pedirMapa = (id: string, me: string) => unwrap<{ ok: boolean; mapa?: Color[] }>(db.rpc("cs_mapa", { p_id: id, p_member: me, p_token: celu() }));

// ---------- Unánimo y Tutti Frutti ----------

const pedirRonda = async <T extends Ronda | null>(pedido: () => PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> => {
  const salio = Date.now();
  const p = await unwrap<T>(pedido());
  if (p) ponerEnHora(p.ahora, salio);
  return p;
};
/** La partida en curso de ese juego, o la recién terminada. Mientras se escribe no trae lo que puso nadie. */
export const useRonda = (juego: Juego, abierto = false) => {
  const qc = useQueryClient();
  return useQuery({
    queryKey: [RONDA, juego],
    queryFn: async () => masNuevaRonda(await pedirRonda<Ronda | null>(() => db.rpc("rd_ver", { p_juego: juego }, { get: true })), qc.getQueryData<Ronda | null>([RONDA, juego])),
    // Escribiendo, cada segundo: el STOP tiene que llegar a todos casi a la vez.
    refetchInterval: (q) => (!abierto ? 15_000 : q.state.data?.fase === "escribiendo" ? 1000 : 2000),
    staleTime: 500,
  });
};
export type JugadaRonda = "crear" | "presente" | "consigna" | "escribir" | "cortar" | "leer" | "mano" | "turno" | "categoria" | "tachar" | "anotar" | "tabla" | "seguir" | "final" | "terminar";
export function useJugarRonda(juego: Juego) {
  const qc = useQueryClient();
  const queryKey = [RONDA, juego];
  return useMutation({
    networkMode: "always",
    mutationFn: ({ f, ...a }: { f: JugadaRonda } & Record<string, unknown>) => pedirRonda<Ronda | null>(() => db.rpc(`rd_${f}`, a)),
    onMutate: () => qc.cancelQueries({ queryKey }),
    onSuccess: async (p) => {
      await qc.cancelQueries({ queryKey });
      qc.setQueryData<Ronda | null>(queryKey, (v) => masNuevaRonda(p, v));
      if (p?.estado === "fin") void qc.invalidateQueries({ queryKey: K.wins });
    },
    onError: () => void qc.invalidateQueries({ queryKey }),
  });
}
/** La hoja se manda sola mientras se escribe: no frena la consulta de cada segundo. */
export function useGuardarHoja(juego: Juego) {
  const qc = useQueryClient();
  return async (p: Pick<Ronda, "id" | "ronda">, me: string, seq: number, palabras: string[], listo: boolean) => {
    const r = await pedirRonda<Ronda>(() => db.rpc("rd_guardar", { p_id: p.id, p_member: me, p_token: celu(), p_ronda: p.ronda, p_seq: seq, p_palabras: palabras, p_listo: listo }));
    qc.setQueryData<Ronda | null>([RONDA, juego], (v) => masNuevaRonda(r, v));
  };
}

// ---------- Premios ----------

export const useAddPremio = () =>
  useListMutation<Premio, Omit<Premio, "created_at" | "deleted_at">>(
    K.premios,
    (row) => unwrap(db.from("premios").upsert(row, { onConflict: "id", ignoreDuplicates: true })),
    (list, v) => [{ ...v, created_at: new Date().toISOString(), deleted_at: null }, ...list.filter((x) => x.id !== v.id)],
  );

export const useDeletePremio = () =>
  useListMutation<Premio, string>(
    K.premios,
    (id) => unwrap(db.from("premios").update({ deleted_at: new Date().toISOString() }).eq("id", id)),
    (list, id) => list.filter((x) => x.id !== id),
  );

/** Cambia cuánto vale un premio. Se puede hasta que cierran las cuentas. */
export const useValorPremio = () =>
  useListMutation<Premio, { id: string; amount_brl_cents: number }>(
    K.premios,
    ({ id, amount_brl_cents }) => unwrap(db.from("premios").update({ amount_brl_cents }).eq("id", id)),
    (list, v) => list.map((x) => (x.id === v.id ? { ...x, ...v } : x)),
  );

// ---------- Cierre de los gastos ----------

const conSenal = <T,>(f: () => Promise<T>): Promise<T> => (navigator.onLine ? f() : Promise.reject(new TypeError("Failed to fetch: offline")));

function useCierreMutation<V>(run: (v: V) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: (v: V) => conSenal(() => run(v)),
    onSettled: () => {
      for (const queryKey of [K.trip, K.pagos, K.expenses, K.premios]) void qc.invalidateQueries({ queryKey }); // sin esperar: ver useListMutation
    },
  });
}

/** `auto`: lo hace la app sola desde el día de cierre. La base ignora las llamadas de más. */
export function useCerrarGastos() {
  return useCierreMutation<{ auto: boolean }>(({ auto }) => unwrap(db.rpc("cerrar_gastos", { p_auto: auto })));
}
export const useReabrirGastos = () => useCierreMutation<void>(() => unwrap(db.rpc("reabrir_gastos")));

const COMPROBANTE = "comprobante";
export function useMarcarPago() {
  return useCierreMutation<{ id: string; quien: string; foto?: string | null }>(({ id, quien, foto }) => unwrap(db.rpc("marcar_pago", { p_pago: id, p_quien: quien, p_foto: foto ?? null })));
}
export const useDesmarcarPago = () => useCierreMutation<{ id: string; quien: string }>(({ id, quien }) => unwrap(db.rpc("desmarcar_pago", { p_pago: id, p_quien: quien })));

/** El comprobante lo pide solo quien paga o quien cobra. No queda guardado en el celular: se puede cambiar, así que se baja cada vez. */
export const useComprobante = (p: Pago, quien: string) =>
  useQuery({ queryKey: [IMG, COMPROBANTE, p.id, p.pagado_at], queryFn: () => unwrap<string | null>(db.rpc("comprobante", { p_pago: p.id, p_quien: quien })), staleTime: 0, gcTime: 0, refetchInterval: false });

/** Desde el día de cierre, el primero que abre la app con señal cierra las cuentas para todos. */
export function useCierreAutomatico() {
  const trip = useTrip();
  const { mutate, isPending } = useCerrarGastos();
  const t = trip.data;
  const toca = !!t?.gastos_cierran && todayISO() >= t.gastos_cierran && !t.gastos_cerrados_at && !t.gastos_reabiertos_at;
  // trip se refresca cada 15 s: si falló por la señal, se reintenta solo.
  useEffect(() => {
    if (toca && !isPending && navigator.onLine && !new URLSearchParams(window.location.search).has("hoy")) mutate({ auto: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toca, trip.dataUpdatedAt]);
}

/** Premio del primero de la tabla individual. */
export function useSetPrize() {
  const qc = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: (prize: string) => (navigator.onLine ? unwrap(db.from("trip").update({ prize }).eq("id", 1)) : Promise.reject(new TypeError("Failed to fetch: offline"))),
    onSuccess: (_r, prize) => {
      qc.setQueryData<Trip>(K.trip, (t) => t && { ...t, prize });
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: K.trip });
    },
  });
}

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
  if (/modo_prueba/.test(m)) return "Modo prueba: se ve todo, no se guarda nada.";
  if (!navigator.onLine || /fetch|network|Load failed|abort|timeout/i.test(m)) return "Sin señal. No se guardó.";
  if (/equipo_propio/.test(m)) return "No podés votar a tu equipo.";
  if (/votacion_cerrada/.test(m)) return "La votación ya cerró.";
  if (/plato_con_votos/.test(m)) return "Ya tiene votos: el equipo no se puede cambiar.";
  if (/gastos_cerrados/.test(m)) return "Las cuentas ya cerraron. Para cambiarlas, reabrilas en Gastos.";
  if (/pago_viejo/.test(m)) return "Las cuentas cambiaron. Fijate de nuevo cuánto es.";
  if (/reto_cumplido/.test(m)) return "Tu dupla ya lo cumplió hoy.";
  return "No se guardó. Probá de nuevo.";
}
