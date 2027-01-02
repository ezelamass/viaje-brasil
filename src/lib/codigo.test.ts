import { describe, expect, it, vi } from "vitest";
import { PALABRAS, TEMAS, TEMATICAS, DIBUJOS_TEMA } from "../data/codigo";
import { DIBUJOS, EXTRAS } from "../data/dibujos";
import { MEMBER_IDS, teamOf } from "../data/roster";
import { ajustar, celu, elegirCartas, masNueva, masSenalada, mezclar, partir, pasar, pistaMala, rotar, sortearLideres, type Partida } from "./codigo";

const hay = import.meta.glob("../../public/dibujos/*.svg", { query: "?url" });
const existsSync = (n: string) => `../../public/dibujos/${n}.svg` in hay;

describe("código secreto: armado", () => {
  it("mezcla a los 12 en dos de 6 sin repetir ni perder a nadie", () => {
    for (let i = 0; i < 50; i++) {
      const e = mezclar(MEMBER_IDS);
      expect(e.a).toHaveLength(6);
      expect([...e.a, ...e.b].sort()).toEqual([...MEMBER_IDS].sort());
    }
  });
  it("con impares la diferencia es de uno", () => {
    const e = mezclar(MEMBER_IDS.slice(0, 7));
    expect(Math.abs(e.a.length - e.b.length)).toBe(1);
  });
  it("partir uno deja enteros a los otros dos y reparte parejo", () => {
    for (let i = 0; i < 30; i++) {
      const { equipos: e, colores } = partir(MEMBER_IDS, "verde", teamOf);
      expect(colores).toEqual({ a: "azul", b: "amarillo" });
      expect([e.a.length, e.b.length]).toEqual([6, 6]);
      expect(e.a.filter((m) => teamOf(m) === "azul")).toHaveLength(4);
      expect(e.b.filter((m) => teamOf(m) === "amarillo")).toHaveLength(4);
    }
  });
  it("si falta gente, el que se parte compensa", () => {
    const { equipos: e } = partir(MEMBER_IDS.filter((m) => m !== "luli" && m !== "mica"), "verde", teamOf);
    expect([e.a.length, e.b.length]).toEqual([5, 5]);
  });
  it("cambiar de lado al líder deja otro líder, y nunca un equipo de uno", () => {
    const e = { a: ["x", "y", "z"], b: ["m", "n"] };
    const r = pasar(e, { a: "x", b: "m" }, "x");
    expect(r.equipos.b).toContain("x");
    expect(r.lideres.a).toBe("y");
    expect(pasar(e, { a: "x", b: "m" }, "n").equipos).toEqual(e);
  });
  it("sacar o sumar a alguien no desarma lo acomodado a mano", () => {
    const e = { a: ["x", "y", "z"], b: ["m", "n"] };
    const l = { a: "x", b: "m" };
    expect(ajustar(e, l, ["y", "z", "m", "n"])).toEqual({ equipos: { a: ["y", "z"], b: ["m", "n"] }, lideres: { a: "y", b: "m" } });
    expect(ajustar(e, l, ["x", "y", "z", "m", "n", "q"]).equipos.b).toEqual(["m", "n", "q"]);
  });
  it("en la revancha lidera otro", () => {
    const e = mezclar(MEMBER_IDS);
    const l = sortearLideres(e);
    const r = rotar(e, l);
    expect(r.a).not.toBe(l.a);
    expect(e.b).toContain(r.b);
  });
});

describe("código secreto: cartas", () => {
  it("25 palabras o 20 dibujos, sin repetir, en todas las temáticas", () => {
    for (const { id } of TEMAS) for (const modo of ["palabras", "dibujos"] as const) for (let i = 0; i < 20; i++) {
      const c = elegirCartas(modo, id);
      expect(new Set(c.map((x) => x.toLowerCase())).size).toBe(modo === "palabras" ? 25 : 20);
    }
  });
  it("todas entran en la carta y no hay repetidas", () => {
    expect(new Set(PALABRAS).size).toBe(PALABRAS.length);
    expect(PALABRAS.length).toBeGreaterThan(300);
    for (const t of Object.values(TEMATICAS)) for (const p of Object.keys(t)) expect(p.length, p).toBeLessThanOrEqual(9);
  });
  it("cada dibujo que se nombra existe", () => {
    const usa = [...Object.keys(DIBUJOS), ...EXTRAS, ...TEMAS.map((t) => t.dibujo), ...Object.values(DIBUJOS_TEMA).flat(), ...Object.values(TEMATICAS).flatMap((t) => Object.values(t))].filter((x): x is string => !!x);
    for (const n of usa) expect(existsSync(n), n).toBe(true);
  });
});

describe("código secreto: jugada", () => {
  it("con el celular lleno igual hay clave, y es siempre la misma", () => {
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => { throw new Error("QuotaExceededError"); } });
    const k = celu();
    expect(k.length).toBeGreaterThan(20);
    expect(celu()).toBe(k);
    vi.unstubAllGlobals();
  });
  it("una respuesta vieja no deshace la jugada ni borra el dedo", () => {
    const x = (id: string, version: number, movs: number) => ({ id, version, movs }) as Partida;
    expect(masNueva(x("p", 3, 1), x("p", 3, 2))?.movs).toBe(2);
    expect(masNueva(x("p", 3, 9), x("p", 4, 0))?.version).toBe(4);
    expect(masNueva(x("p", 5, 0), x("p", 4, 7))?.version).toBe(5);
    expect(masNueva(x("q", 1, 0), x("p", 9, 9))?.id).toBe("q");
    expect(masNueva(null, x("p", 1, 1))).toBeNull();
  });
  const p = { modo: "palabras" as const, cartas: ["botella", "león", "luz"], abiertas: { 2: "a" as const } };
  it("la pista es una palabra que no está en la mesa", () => {
    expect(pistaMala(p, "mar azul")).toMatch(/una sola/);
    expect(pistaMala(p, "Botellas")).toMatch(/mesa/);
    expect(pistaMala(p, "leon")).toMatch(/mesa/);
    expect(pistaMala(p, "luz")).toBeNull(); // ya se dio vuelta
    expect(pistaMala(p, "mar")).toBeNull();
  });
  it("gana la más señalada y el empate es igual para todos", () => {
    expect(masSenalada({})).toBeNull();
    expect(masSenalada({ x: 3, y: 1, z: 3 })).toEqual({ carta: 3, quienes: ["x", "z"] });
    expect(masSenalada({ y: 7, x: 2 })?.carta).toBe(2);
  });
});
