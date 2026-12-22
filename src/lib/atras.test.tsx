import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { useAtras } from "./atras";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
const Capa = ({ close }: { close: () => void }) => (useAtras(close), null);
const espera = () => act(() => new Promise<void>((r) => setTimeout(r, 40)));

it("con tres capas, «atrás» cierra solo la de arriba", async () => {
  const cerradas: string[] = [];
  let n = 1;
  const root = createRoot(document.createElement("div"));
  const pintar = () => root.render(<>{["a", "b", "c"].slice(0, n).map((k) => <Capa key={k} close={() => { cerradas.push(k); n--; pintar(); }} />)}</>);
  for (n = 1; n <= 3; n++) act(pintar);
  n = 3;
  history.back();
  await espera();
  expect(cerradas).toEqual(["c"]);
  history.back();
  await espera();
  expect(cerradas).toEqual(["c", "b"]);
  act(() => root.unmount());
});
