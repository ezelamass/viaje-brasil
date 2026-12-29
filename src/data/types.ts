export type TeamId = "azul" | "verde" | "amarillo";
export type Member = { id: string; name: string; team_id: TeamId };
export type Team = { id: TeamId; name: string };
export type Trip = { name: string; start_date: string | null; end_date: string | null; votes_reveal_at: string | null; ars_per_brl: number | null; chat_url: string | null; departs_at: string | null; prize: string | null } & Cierre;
/** Cierre de los gastos. Todo opcional: falta en la caché vieja del celular. */
export type Cierre = { gastos_cierran?: string; gastos_cerrados_at?: string | null; gastos_reabiertos_at?: string | null };
/** Una transferencia del cierre, en pesos enteros. */
export type Pago = { id: string; de: string; para: string; ars: number; pagado_at: string | null; pagado_por: string | null; con_comprobante: boolean };
export type Info = { id: number; sort: number; icon: string; title: string; body: string };
export type TripDay = { block: number; day: string };
export type Period = "dia" | "manana" | "tarde" | "noche";
export type Kind = "playa" | "trilha" | "barco" | "salida" | "otro";
export type Difficulty = "facil" | "media" | "dificil";
export type Plan = {
  id: string;
  block: number | null;
  period: Period;
  kind: Kind;
  title: string;
  place: string | null;
  duration_min: number | null;
  duration_max: number | null;
  cost_brl_cents: number | null;
  difficulty: Difficulty | null;
  how_to_get: string | null;
  bring: string | null;
  notes: string | null;
  source_url: string | null;
  confirmed: boolean;
  created_by: string | null;
  created_at: string;
  deleted_at: string | null;
};
export type Expense = {
  id: string;
  kind: "expense" | "transfer";
  title: string;
  amount_cents: number;
  currency: "BRL" | "ARS";
  ars_per_brl: number | null;
  amount_brl_cents: number;
  payer: string;
  split: string[];
  spent_on: string;
  created_by: string;
  created_at: string;
  deleted_at: string | null;
};
export type Meal = { id: string; day: string; slot: "almuerzo" | "cena"; team_id: TeamId | null; dish: string | null };
export type ShopCategory = "comidas" | "desayuno" | "higiene";
export type ShopItem = { id: string; name: string; category: ShopCategory; qty: string | null; checked_by: string | null; created_at: string; deleted_at: string | null };
export type Point = { id: string; team_id: TeamId; amount: number; reason: string; created_by: string; created_at: string; deleted_at: string | null };
export type VoteStatus = { meal_id: string; voter: string };
export type VoteResult = { team_id: TeamId; average: number; votes: number };
export type { Win } from "../lib/games";

type CasaDato = { icon: string; title: string; body: string };
/** Detalles de la casa (viaje.casa.data). */
export type Casa = {
  titulo: string;
  barrio: string;
  numeros: [string, string][];
  intro: string;
  anfitriona: string;
  claves: CasaDato[];
  sirve: CasaDato[];
  camas: [string, string][];
  camasNota: string;
  servicios: [string, string[]][];
  no: string[];
  extra: string[];
};
export type CasaFoto = { id: number; room: string; w: number; h: number };

export type PlanFoto = { id: string; plan_id: string };
/** Historia de 24 h. Sin foto solo si comparte otra (`reply_to`). La imagen se pide aparte. */
/** `caption_x/y`: dónde va el texto, en fracciones de la foto (lib/historias.ts). Sin eso, abajo. */
export type Comentario = { id: string; historia: string; member: string; texto: string; created_at: string };
export type Historia = { id: string; member: string; caption: string | null; caption_x?: number | null; caption_y?: number | null; caption_font?: number | null; caption_bg?: boolean | null; reply_to: string | null; con_foto: boolean; created_at: string };
