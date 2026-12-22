import { describe, expect, it } from "vitest";
import { norm, search, type Dict } from "./dicionario";

const D: Dict = {
  es: [["playa", "praia"], ["cuenta", "conta"], ["cerveza", "cerveja"], ["cuento", "conto"], ["café", "café"]],
  pt: [["conta", "cuenta, factura"], ["praia", "playa"], ["contador", "contador"], ["obrigado", "gracias"]],
};

describe("diccionario", () => {
  it("ignora tildes, mayúsculas y espacios", () => {
    expect(norm("  Café  ")).toBe("cafe");
  });
  it("busca en los dos idiomas sin elegir", () => {
    expect(search(D, "playa")[0]).toMatchObject({ dir: "es", trans: "praia", exact: true });
    expect(search(D, "obrigado")[0]).toMatchObject({ dir: "pt", trans: "gracias" });
  });
  it("respeta el sentido elegido cuando la palabra está en los dos idiomas", () => {
    expect(search(D, "contador", 8, "pt")[0]).toMatchObject({ dir: "pt", exact: true });
    const vaso: Dict = { es: [["vaso", "copo"]], pt: [["vaso", "maceta"]] };
    expect(search(vaso, "vaso", 8, "es").map((h) => h.trans)).toEqual(["copo"]);
    expect(search(vaso, "vaso", 8, "pt").map((h) => h.trans)).toEqual(["maceta"]);
  });
  // Lo exacto va antes que lo que solo empieza igual: «conta» → cuenta, no contador.
  it("prioriza la palabra exacta", () => {
    const r = search(D, "conta");
    expect(r[0]).toMatchObject({ word: "conta", exact: true });
    expect(r.map((h) => h.word)).toContain("contador");
  });
  it("encuentra sin la tilde", () => {
    expect(search(D, "cafe")[0].word).toBe("café");
  });
  it("no busca con menos de dos letras", () => {
    expect(search(D, "c")).toEqual([]);
  });
});

import { enPortugues } from "./voz";
describe("pronunciación", () => {
  // Solo se pronuncia portugués: de un resultado español se lee la traducción, no la palabra.
  it("lee la palabra portuguesa de cada resultado", () => {
    expect(enPortugues("es", "hola", "oi, olá, alô")).toBe("oi");
    expect(enPortugues("pt", "obrigado", "gracias")).toBe("obrigado");
  });
});
