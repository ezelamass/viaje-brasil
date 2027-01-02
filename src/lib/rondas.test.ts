import { describe, expect, it } from "vitest";
import { CONSIGNAS } from "../data/consignas";
import { CATEGORIAS, CATEGORIAS_EXTRA, LETRAS } from "../data/tutti";
import sql from "../../db/viaje-rondas.sql?raw";
import { vi } from "vitest";
import { pendientes, arranca, avisoManos, avisoTutti, errorRonda, faltanAnotar, horaBase, letraQueGira, masNuevaRonda, misma, notas, otraConsigna, parecidas, ponerEnHora, proximo, punta, sinDecir, tabla, tuyaParecida, type Ronda } from "./rondas";

const R = (x: Partial<Ronda>): Ronda => ({ id: "p", juego: "unanimo", estado: "jugando", fase: "revision", jugadores: ["a", "b", "c"], rondas: 5, ronda: 1, segundos: null, categorias: [], consigna: "x", usadas: [], lector: "a", empieza_at: null, corta_at: null, corto: null, turno: "a", cantadas: [], cat: 0, tachadas: {}, ganadores: null, movs: 1, ahora: "2027-01-01T00:00:00Z", creada_por: "a", created_at: "2027-01-01T00:00:00Z", presentes: [], listos: [], hojas: {}, puntos: {}, sumas: {}, ...x });
const yo = (x: string) => x.toUpperCase();

describe("no perder puntos", () => {
  it("lo que falta anotar se mira en toda la ronda, no solo en la categoría abierta", () => {
    const p = R({ juego: "tutti", categorias: ["Color", "Animal"], cat: 1, hojas: { a: ["azul", "ave"], b: ["ante", ""], c: [] }, puntos: { a: { 1: 10 }, b: { 0: 10 } } });
    expect(faltanAnotar(p)).toEqual([]);
    expect(pendientes(p)).toEqual(["a"]);
  });
  it("si la ronda ya siguió, avisa solo por lo que era tuyo", () => {
    expect(errorRonda(new Error("cambio"), "anotar")).toMatch(/no se guardó/);
    expect(errorRonda(new Error("cambio"), "mano")).toMatch(/no se guardó/);
    expect(errorRonda(new Error("cambio"), "seguir")).toBeNull();
    expect(errorRonda(new Error("cambio"))).toBeNull();
  });
});

describe("banco", () => {
  it("más de 120 consignas distintas y que entran", () => {
    expect(CONSIGNAS.length).toBeGreaterThanOrEqual(120);
    expect(new Set(CONSIGNAS.map((c) => c.toLowerCase())).size).toBe(CONSIGNAS.length);
    for (const c of CONSIGNAS) expect(c.length, c).toBeLessThanOrEqual(70);
  });
  it("no repite consigna mientras queden", () => {
    expect(otraConsigna(CONSIGNAS.slice(1), [])).toBe(CONSIGNAS[0]);
    expect(otraConsigna([CONSIGNAS[0]], CONSIGNAS.slice(0, -1))).toBe(CONSIGNAS.at(-1));
    expect(CONSIGNAS).toContain(otraConsigna(CONSIGNAS, CONSIGNAS));
  });
  it("las letras de la ruleta son las que sortea la base", () => {
    expect(sql).toContain(`'${LETRAS.join(" ")}'`);
    for (const l of "KÑWXY") expect(LETRAS).not.toContain(l);
    expect(letraQueGira(100, "M")).toBe("M");
  });
  it("las categorías no se repiten y entran en la base", () => {
    const t = [...CATEGORIAS, ...CATEGORIAS_EXTRA];
    expect(new Set(t).size).toBe(t.length);
    for (const c of t) expect(c.length).toBeLessThanOrEqual(30);
  });
});

describe("palabras", () => {
  it("la misma, aunque cambie tilde, mayúscula, artículo o plural", () => {
    for (const [a, b] of [["Árbol", "arbol"], ["los regalos", "Regalo"], ["Vitel toné", "vitel tone"], ["flores", "flor"], ["Colombia", " colombia "]]) expect(misma(a, b), `${a}/${b}`).toBe(true);
    for (const [a, b] of [["mar", "mal"], ["", ""], ["pan", "panes dulces"]]) expect(misma(a, b), `${a}/${b}`).toBe(false);
  });
  it("sugiere las que podrían ser la misma y no molesta con las otras", () => {
    for (const [a, b] of [["arbolito", "armar el árbol"], ["comprar regalos", "abrir regalos"], ["protector solar", "el protector"], ["sombrilla", "sombriya"], ["pan dulce", "comer pan dulce"]]) expect(parecidas(a, b), `${a}/${b}`).toBe(true);
    for (const [a, b] of [["comer sandía", "comer vitel toné"], ["tigre", "animal salvaje"], ["mate", "mar"], ["hacer asado", "hacer fiaca"], ["sol", "sal"]]) expect(parecidas(a, b), `${a}/${b}`).toBe(false);
  });
  it("arranca con la letra, con o sin artículo", () => {
    expect(arranca("Árbol", "A")).toBe(true);
    expect(arranca("El Salvador", "S")).toBe(true);
    expect(arranca("mesa", "P")).toBe(false);
  });
});

describe("unánimo", () => {
  const hojas = { a: ["arbolito", "", "regalos", "", ""], b: ["armar el árbol", "brindar", "", "", ""], c: ["", "", "", "", ""] };
  it("quién tiene palabras sin decir y a quién le toca", () => {
    const p = R({ hojas, cantadas: [{ de: "a", palabra: "arbolito", manos: { a: 0, b: 0 } }] });
    expect(sinDecir(p, "a")).toEqual([2]);
    expect(sinDecir(p, "b")).toEqual([1]);
    expect(proximo(p, null)).toBe("a");
    expect(proximo(p, "a")).toBe("b");
    expect(proximo(p, "b")).toBeNull();
    expect(proximo({ ...p, lector: "b" }, "b")).toBe("a");
  });
  it("avisa si el número no cierra con las manos, y nada más", () => {
    const c = { de: "a", palabra: "x", manos: { a: 0, b: 1, c: 2, d: 0 } };
    expect(avisoManos(c, 3)).toBe("Levantaron la mano 4 y anotaste 3.");
    expect(avisoManos(c, 4)).toBeNull();
    expect(avisoManos(c, undefined)).toBeNull();
    expect(avisoManos({ ...c, manos: { a: 0 } }, 2)).toMatch(/serían 0/);
    expect(avisoManos({ ...c, manos: { a: 0 } }, 0)).toBeNull();
  });
  it("señala la tuya que se parece, sin marcarla", () => {
    const p = R({ hojas });
    expect(tuyaParecida(p, "b", "arbolito")).toBe(0);
    expect(tuyaParecida(p, "c", "arbolito")).toBeNull();
    expect(p.cantadas).toEqual([]);
  });
  it("solo se anota donde levantaste la mano", () => {
    const p = R({ hojas, cantadas: [{ de: "a", palabra: "arbolito", manos: { a: 0, b: 0 } }, { de: "a", palabra: "regalos", manos: { a: 2 } }], puntos: { a: { 0: 2 } } });
    expect(notas(p, "b", yo)).toEqual([{ item: 0, palabra: "armar el árbol", pts: undefined, aviso: null }]);
    expect(faltanAnotar(p)).toEqual(["a", "b"]);
  });
});

describe("tutti frutti", () => {
  const p = R({ juego: "tutti", consigna: "M", categorias: ["Animal", "Color"], hojas: { a: ["mono", "marrón"], b: ["Monos", ""], c: ["mula", "azul"] } });
  const av = (m: string, cat: number, pts: number, q = p) => avisoTutti(q, m, cat, pts, yo);
  it("20, 10, 5 y 0", () => {
    expect(av("a", 0, 10)).toBe("B puso lo mismo: serían 5.");
    expect(av("a", 0, 5)).toBeNull();
    expect(av("c", 0, 10)).toBeNull();
    expect(av("c", 0, 20)).toMatch(/serían 10/);
    expect(av("b", 1, 10)).toMatch(/serían 0/);
    expect(av("b", 1, 0)).toBeNull();
    expect(av("c", 1, 10)).toMatch(/no arranca con M/);
  });
  it("lo tachado no cuenta ni para el dueño ni para los demás", () => {
    const q = { ...p, tachadas: { "1:c": true as const } };
    expect(av("a", 1, 10, q)).toMatch(/serían 20/);
    expect(av("a", 1, 20, q)).toBeNull();
    expect(av("c", 1, 10, q)).toMatch(/no la aceptó/);
  });
  it("si se parece a la de otro, pregunta", () => {
    const q = R({ juego: "tutti", consigna: "C", categorias: ["País"], hojas: { a: ["Colombia"], b: ["Colonbia"] } });
    expect(av("a", 0, 10, q)).toMatch(/¿No es la misma/);
    expect(av("a", 0, 5, q)).toBeNull();
  });
});

describe("partida", () => {
  it("tabla con el orden de antes, puestos compartidos y empate arriba", () => {
    const t = tabla({ jugadores: ["a", "b", "c"], ronda: 2, sumas: { 1: { a: 5, b: 1 }, 2: { b: 4, c: 3 } } });
    expect(t.map((x) => [x.member, x.total, x.suma, x.puesto, x.antes])).toEqual([["a", 5, 0, 1, 0], ["b", 5, 4, 1, 1], ["c", 3, 3, 3, 2]]);
    expect(punta(t)).toEqual(["a", "b"]);
    expect(punta(tabla({ jugadores: ["a"], ronda: 1, sumas: {} }))).toEqual([]);
  });
  it("una respuesta vieja no deshace nada, ni reabre la ronda que cerró por tiempo", () => {
    const a = R({ movs: 4, fase: "escribiendo", ahora: "2027-01-01T00:00:01Z" });
    const b = R({ movs: 4, fase: "revision", ahora: "2027-01-01T00:00:03Z" });
    expect(masNuevaRonda(a, b)).toBe(b);
    expect(masNuevaRonda(b, a)).toBe(b);
    expect(masNuevaRonda(R({ movs: 5 }), b)?.movs).toBe(5);
    expect(masNuevaRonda(null, b)).toBeNull();
    const nueva = R({ id: "q", created_at: "2027-01-02T00:00:00Z" });
    expect(masNuevaRonda(R({ estado: "fin" }), nueva)).toBe(nueva);
  });
  it("la hora sale de la respuesta más rápida, y una lenta no la corre", () => {
    vi.useFakeTimers({ now: 1_000_000 });
    const resp = (tardo: number) => ponerEnHora(new Date(Date.now() + 5000 - tardo / 2).toISOString(), Date.now() - tardo);
    resp(100);
    expect(horaBase() - Date.now()).toBe(5000);
    vi.advanceTimersByTime(70_000);
    ponerEnHora(new Date(Date.now()).toISOString(), Date.now() - 5000); // lenta, aunque la buena ya venció
    expect(horaBase() - Date.now()).toBe(5000);
    vi.useRealTimers();
  });
  it("si otro se adelantó no hay error que mostrar", () => {
    expect(errorRonda(new Error("cambio"))).toBeNull();
    expect(errorRonda(new Error("otro_celu"))).toMatch(/otro celu/);
  });
});
