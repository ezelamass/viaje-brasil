// Pronunciación en portugués de Brasil con la voz del celular (Web Speech API): gratis y,
// con la voz descargada (Android e iPhone la traen), sin señal.

export const puedeHablar = () => typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

/** La palabra en portugués de un resultado: la buscada si era portugués, la primera traducción si era español. */
export const enPortugues = (dir: "es" | "pt", word: string, trans: string) => (dir === "pt" ? word : trans.split(",")[0].trim());

function vozBrasil(): SpeechSynthesisVoice | undefined {
  const vs = window.speechSynthesis.getVoices();
  return vs.find((v) => v.lang.replace("_", "-").toLowerCase() === "pt-br") ?? vs.find((v) => v.lang.toLowerCase().startsWith("pt"));
}

export function decir(texto: string) {
  if (!puedeHablar()) return;
  const s = window.speechSynthesis;
  s.cancel(); // si tocás otra, corta la anterior
  const u = new SpeechSynthesisUtterance(texto);
  u.lang = "pt-BR";
  const v = vozBrasil();
  if (v) u.voice = v;
  u.rate = 0.85; // un poco más lento, para escucharlo bien
  s.speak(u);
}

// Chrome carga las voces tarde: pedirlas una vez al arrancar las deja listas para el primer toque.
if (puedeHablar()) window.speechSynthesis.getVoices();
