// Firma y manda los avisos push del viaje. La llama la base (viaje.push_mandar) con los celulares ya elegidos.
// No usa service_role: lo único que escribe es la baja de celulares que ya no existen, con la clave pública.
// Después del viaje se borra junto con sus tres secrets (ver db/viaje-avisos-baja.sql).
import webpush from "npm:web-push@3.6.7";

type Sub = { endpoint: string; keys: { p256dh: string; auth: string } };

const env = (k: string) => Deno.env.get(k) ?? "";
const TOKEN = env("VIAJE_PUSH_TOKEN");
webpush.setVapidDetails("https://viaje-brasil-swart.vercel.app", env("VIAJE_VAPID_PUBLIC"), env("VIAJE_VAPID_PRIVATE"));

const baja = (endpoint: string) =>
  fetch(`${env("SUPABASE_URL")}/rest/v1/rpc/push_baja`, {
    method: "POST",
    headers: { apikey: env("SUPABASE_ANON_KEY"), "content-type": "application/json", "content-profile": "viaje" },
    body: JSON.stringify({ p_endpoint: endpoint }),
  });

Deno.serve(async (req) => {
  if (!TOKEN || req.headers.get("x-viaje-token") !== TOKEN) return new Response("no", { status: 401 });
  const { subs, aviso } = (await req.json()) as { subs: Sub[]; aviso: unknown };
  const estados = await Promise.all(
    subs.map(async (s) => {
      try {
        const r = await webpush.sendNotification(s, JSON.stringify(aviso), { TTL: 12 * 3600, urgency: "high", timeout: 10_000 });
        return r.statusCode;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode ?? 0;
        // 404 y 410: desinstaló la app o apagó los avisos.
        if (code === 404 || code === 410) await baja(s.endpoint);
        else console.error("push", new URL(s.endpoint).host, code, (e as { body?: string }).body ?? String(e));
        return code;
      }
    }),
  );
  return Response.json({ estados });
});
