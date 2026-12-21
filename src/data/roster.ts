// El grupo es fijo y viene en el brief: tenerlo en el código permite que la
// pantalla "Quién sos" funcione la primera vez, aun sin señal.
import type { Member, TeamId } from "./types";

export const TEAMS: { id: TeamId; name: string; short: string; cls: string }[] = [
  { id: "azul", name: "Azul", short: "Az", cls: "t-azul" },
  { id: "verde", name: "Verde", short: "Ve", cls: "t-verde" },
  { id: "amarillo", name: "Amarillo", short: "Am", cls: "t-amar" },
];

export const MEMBERS: Member[] = [
  { id: "luli", name: "Luli", team_id: "azul" },
  { id: "mica", name: "Mica", team_id: "azul" },
  { id: "moli", name: "Moli", team_id: "azul" },
  { id: "juan", name: "Juan", team_id: "azul" },
  { id: "benito", name: "Benito", team_id: "verde" },
  { id: "fausti", name: "Fausti", team_id: "verde" },
  { id: "sofi", name: "Sofi", team_id: "verde" },
  { id: "eze", name: "Eze", team_id: "verde" },
  { id: "cande", name: "Cande", team_id: "amarillo" },
  { id: "tade", name: "Tade", team_id: "amarillo" },
  { id: "asconita", name: "Asconita", team_id: "amarillo" },
  { id: "luan", name: "Luana", team_id: "amarillo" },
];

export const MEMBER_IDS = MEMBERS.map((m) => m.id);

// Iniciales que no se repiten entre los 12 (Luli/Luana, Mica/Moli).
const INITIALS: Record<string, string> = {
  luli: "L", mica: "Mi", moli: "Mo", juan: "J", benito: "B", fausti: "F",
  sofi: "S", eze: "E", cande: "C", tade: "T", asconita: "A", luan: "Lu",
};

export const member = (id: string) => MEMBERS.find((m) => m.id === id);
export const nameOf = (id: string) => member(id)?.name ?? id;
export const initials = (id: string) => INITIALS[id] ?? id.slice(0, 2);
export const team = (id: TeamId | null | undefined) => TEAMS.find((t) => t.id === id);
export const teamCls = (id: TeamId | null | undefined) => team(id)?.cls ?? "";
export const teamOf = (memberId: string) => member(memberId)?.team_id;
export const membersOf = (t: TeamId) => MEMBERS.filter((m) => m.team_id === t);
