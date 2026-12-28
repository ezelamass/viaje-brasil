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
import { leer, pedir, telLindo } from "./emergencia";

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
});
