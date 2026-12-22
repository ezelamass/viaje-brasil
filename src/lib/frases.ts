// Reproduce las frases grabadas. Los audios se bajan enteros antes de sonar: Safari no reproduce
// un mp3 que sale de la caché del service worker (pide pedazos y recibe el archivo completo).
import { FRASES } from "../data/frases";
import { decir } from "./voz";

const URLS = import.meta.glob<string>("../assets/frases/*.mp3", { eager: true, query: "?url", import: "default" });
export const urlDe = (id: string): string | undefined => URLS[`../assets/frases/${id}.mp3`];

const listos = new Map<string, string>();
const bajar = async (id: string) => {
  const ya = listos.get(id);
  if (ya) return ya;
  const r = await fetch(urlDe(id)!);
  if (!r.ok) throw new Error("audio");
  const u = URL.createObjectURL(await r.blob());
  listos.set(id, u);
  return u;
};

/** Deja los audios listos para que suenen en el toque. Si alguno falla, se reintenta al tocarlo. */
export const preparar = () => FRASES.forEach((t) => t.frases.forEach((f) => void bajar(f.id).catch(() => {})));

let audio: HTMLAudioElement | null = null;
let turno = 0;

export function parar() {
  turno++;
  audio?.pause();
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
}

/** Suena la frase; `fin` avisa cuando termina. Si el audio no se puede usar, la dice la voz del celular. */
export async function escuchar(id: string, pt: string, lento: boolean, fin: () => void) {
  parar();
  const mio = turno;
  const a = (audio ??= new Audio());
  try {
    const src = listos.get(id) ?? (await bajar(id));
    if (mio !== turno) return;
    a.src = src;
    a.playbackRate = a.defaultPlaybackRate = lento ? 0.7 : 1;
    a.onended = () => mio === turno && fin();
    await a.play();
  } catch {
    if (mio !== turno) return; // tocaron otra
    decir(pt);
    fin();
  }
}
