import { beforeEach, describe, expect, it, vi } from "vitest";
const rpc = vi.hoisted(() => vi.fn());
vi.mock("../data/supabase", () => ({
  db: { rpc },
  unwrap: async (p: Promise<{ data: unknown; error: { message: string } | null }>) => {
    const r = await p;
    if (r.error) throw new Error(r.error.message);
    return r.data;
  },
}));
import { guardar, leer, normalTel, pedir, queFalta, telLindo, type Ficha } from "./emergencia";

const mem = new Map<string, string>();
beforeEach(() => {
  mem.clear();
  vi.stubGlobal("localStorage", { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v), removeItem: (k: string) => mem.delete(k) });
});

describe("información de emergencia", () => {
  it("queda en el celular para verla sin señal", async () => {
    rpc.mockResolvedValueOnce({ data: [{ member: "x" }], error: null });
    await pedir("abcd");
    rpc.mockResolvedValueOnce({ data: null, error: { message: "Failed to fetch" } });
    await expect(pedir("abcd")).rejects.toThrow();
    expect(leer()?.fichas).toHaveLength(1);
  });
  it("si cambia la clave, se borra del celular", async () => {
    rpc.mockResolvedValueOnce({ data: [{ member: "x" }], error: null });
    await pedir("abcd");
    rpc.mockResolvedValueOnce({ data: null, error: { message: "clave_incorrecta" } });
    await expect(pedir("abcd")).rejects.toThrow();
    expect(leer()).toBeNull();
  });
  it("un teléfono raro no se rompe", () => {
    expect(telLindo("+5491100001111")).toBe("+54 9 11 0000-1111");
    expect(telLindo("192")).toBe("192");
  });
  it("al guardar manda solo lo que cambió, con la clave de este celular", async () => {
    rpc.mockResolvedValueOnce({ data: [], error: null });
    await pedir("abcd");
    rpc.mockResolvedValueOnce({ data: [{ member: "x" }], error: null });
    await guardar("x", { dni: "1" });
    expect(rpc).toHaveBeenLastCalledWith("guardar_emergencia", { p_clave: "abcd", p_member: "x", p_datos: { dni: "1" } });
    expect(leer()?.fichas).toHaveLength(1);
  });
  it("entiende los teléfonos como los escribe la gente", () => {
    for (const t of ["11 0000-1111", "011 15 0000 1111", "15 0000 1111", "+54 9 11 0000-1111", "0054 9 11 00001111", "5491100001111"]) expect(normalTel(t)).toBe("+5491100001111");
    expect(normalTel("0223 15 000-1111")).toBe("+5492230001111");
    expect(normalTel("+55 48 90000-1111")).toBe("+5548900001111");
    // +54 con el 15 local, y un fijo.
    expect(normalTel("+54 11 15 0000-1111")).toBe("+5491100001111");
    expect(normalTel("+54 9 011 0000-1111")).toBe("+5491100001111");
    expect(normalTel("+54 11 4000-1111")).toBe("+541140001111");
    expect(telLindo("+541140001111")).toBe("+54 11 4000-1111");
    expect(normalTel("+54 11 0000")).toBeNull();
    for (const t of ["", "1234", "0000-1111", "hola"]) expect(normalTel(t)).toBeNull();
  });
  it("dice qué falta", () => {
    expect(queFalta(undefined)).toHaveLength(4);
    expect(queFalta({ dni: "1", cobertura: "a", socio: "1", contactos: [] } as unknown as Ficha)).toEqual(["un familiar"]);
  });
  it("sin lugar en el celular, igual se puede guardar", async () => {
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => { throw new Error("quota"); }, removeItem: () => {} });
    rpc.mockResolvedValue({ data: [], error: null });
    await pedir("abcd");
    await guardar("x", { dni: "1" });
    expect(rpc).toHaveBeenLastCalledWith("guardar_emergencia", expect.objectContaining({ p_clave: "abcd" }));
  });
});
