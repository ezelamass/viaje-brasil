import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { useAtras } from "./atras";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
const Capa = ({ close }: { close: () => void }) => (useAtras(close), null);
const espera = () => act(() => new Promise<void>((r) => setTimeout(r, 40)));

/** Dibuja las capas abiertas; cerrar una con «atrás» la saca de la lista. */
function app() {
  const cerradas: string[] = [];
  let abiertas: string[] = [];
  const root = createRoot(document.createElement("div"));
  const pintar = () => root.render(<>{abiertas.map((k) => <Capa key={k} close={() => { cerradas.push(k); abiertas = abiertas.filter((x) => x !== k); pintar(); }} />)}</>);
  const abrir = async (...ks: string[]) => { abiertas = ks; await act(async () => pintar()); };
  fin = async () => { await abrir(); await espera(); act(() => root.unmount()); };
  return { cerradas, abrir };
}
let fin = async () => {};
afterEach(() => fin());

it("con tres capas, «atrás» cierra solo la de arriba", async () => {
  const { cerradas, abrir } = app();
  await abrir("a");
  await abrir("a", "b");
  await abrir("a", "b", "c");
  history.back();
  await espera();
  expect(cerradas).toEqual(["c"]);
  history.back();
  await espera();
  expect(cerradas).toEqual(["c", "b"]);
});

// Tocar un aviso con una foto de la casa abierta: se van dos capas y entra la app.
it("si dos capas dejan lugar a una nueva, la nueva queda abierta", async () => {
  const { cerradas, abrir } = app();
  await abrir("casa");
  await abrir("casa", "foto");
  await abrir("app");
  await espera();
  expect(cerradas).toEqual([]);
  history.back();
  await espera();
  expect(cerradas).toEqual(["app"]);
});

// A la medianoche del 3 de enero se va la capa de la portada con un formulario abierto.
it("si se va una capa de abajo, la de arriba queda abierta", async () => {
  const { cerradas, abrir } = app();
  await abrir("portada");
  await abrir("portada", "form");
  await abrir("form");
  await espera();
  expect(cerradas).toEqual([]);
  history.back();
  await espera();
  expect(cerradas).toEqual(["form"]);
});

it("ir hacia adelante no cierra nada", async () => {
  const { cerradas, abrir } = app();
  await abrir("a");
  await abrir("a", "b");
  history.back();
  await espera();
  history.forward();
  await espera();
  expect(cerradas).toEqual(["b"]);
});
