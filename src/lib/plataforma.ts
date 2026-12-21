// ¿iPhone o Android? Para mandar a cada uno a su tienda.
export type OS = "ios" | "android" | "otro";

export function os(ua = typeof navigator === "undefined" ? "" : navigator.userAgent, touch = typeof navigator === "undefined" ? 0 : navigator.maxTouchPoints): OS {
  if (/android/i.test(ua)) return "android";
  if (/iphone|ipad|ipod/i.test(ua)) return "ios";
  // iPad con iPadOS se presenta como Mac: se lo reconoce por la pantalla táctil.
  if (/macintosh/i.test(ua) && touch > 1) return "ios";
  return "otro";
}

/** ARQ (ex DolarApp): pagar con Pix en reales. */
export const ARQ = {
  ios: "https://apps.apple.com/ar/app/id1567954123",
  android: "https://play.google.com/store/apps/details?id=com.dolarapp",
};
