// Comentarios en camino. Viven fuera del chat: cerrarlo (o una recarga por versión nueva) no puede perder lo escrito.
import { useSyncExternalStore } from "react";

export type Envio = { id: string; historia: string; texto: string; fallo: boolean };
const KEY = "viaje.envios";
const oyen = new Set<() => void>();

function leer(): Envio[] {
  try {
    const l = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
    // Después de recargar no hay nada en vuelo: lo que quedó, hay que mandarlo de nuevo (el id evita duplicar).
    return Array.isArray(l) ? l.map((e: Envio) => ({ ...e, fallo: true })) : [];
  } catch {
    return [];
  }
}
let todos = leer();

function cambiar(l: Envio[]) {
  todos = l;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(l));
  } catch {
    /* sin lugar: igual queda en memoria */
  }
  oyen.forEach((f) => f());
}
export const poner = (e: Envio) => cambiar([...todos.filter((x) => x.id !== e.id), e]);
export const sacar = (id: string) => cambiar(todos.filter((x) => x.id !== id));

export const useEnvios = () =>
  useSyncExternalStore(
    (f) => {
      oyen.add(f);
      return () => oyen.delete(f);
    },
    () => todos,
  );
