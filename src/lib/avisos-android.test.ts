import swCodigo from "../../public/push-sw.js?raw";
import { beforeEach, describe, expect, it, vi } from "vitest";
const rpc = vi.hoisted(() => vi.fn());
vi.mock("../data/supabase", () => ({ db: { rpc }, unwrap: async (p: Promise<{ data: unknown }>) => (await p).data }));
import { prenderAvisos } from "./avisos";

/** Un celular de mentira: cada subscribe() da una suscripción nueva; la actual sigue hasta que se tira. */
function celular(inicial: string | null) {
  let actual = inicial;
  let n = 0;
  const sub = (id: string) => ({ toJSON: () => ({ endpoint: id, keys: { p256dh: "p", auth: "a" } }), unsubscribe: async () => ((actual = null), true) });
  const pushManager = { getSubscription: async () => (actual ? sub(actual) : null), subscribe: async () => sub((actual ??= `nueva${++n}`)) };
  Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { ready: Promise.resolve({ pushManager }) } });
  vi.stubGlobal("Notification", { permission: "granted", requestPermission: async () => "granted" });
  vi.stubGlobal("PushManager", class {});
}
beforeEach(() => {
  rpc.mockReset();
});

describe("avisos en Android", () => {
  it("una suscripción que ya rebotó se cambia por otra", async () => {
    celular("muerta");
    rpc.mockImplementation(async (_: string, a: { p_endpoint: string }) => ({ data: a.p_endpoint !== "muerta" }));
    expect(await prenderAvisos("eze")).toBe(true);
    expect(rpc.mock.calls.map((c) => c[1].p_endpoint)).toEqual(["muerta", "nueva1"]);
  });
  it("una que anda no se toca", async () => {
    celular("buena");
    rpc.mockResolvedValue({ data: true });
    await prenderAvisos("eze");
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it("el segundo aviso con la misma etiqueta vuelve a sonar, y sin datos igual se muestra", async () => {
    const oye: Record<string, (e: unknown) => void> = {};
    const mostrar = vi.fn();
    new Function("self", swCodigo)({ addEventListener: (t: string, f: (e: unknown) => void) => (oye[t] = f), registration: { showNotification: mostrar } });
    oye.push({ data: { json: () => ({ title: "Eze subió una historia", tag: "hist-eze" }) }, waitUntil: () => {} });
    oye.push({ data: null, waitUntil: () => {} });
    expect(mostrar.mock.calls[0][1]).toMatchObject({ tag: "hist-eze", renotify: true });
    expect(mostrar.mock.calls[1][1].renotify).toBe(false);
  });
});
