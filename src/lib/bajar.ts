import { os } from "./plataforma";

/** Guarda una foto en el celular. En iPhone el link de descarga no llega a Fotos: va por «Compartir → Guardar imagen». */
export async function bajar(dataUrl: string, nombre: string): Promise<boolean> {
  const bytes = Uint8Array.from(atob(dataUrl.split(",")[1]), (c) => c.charCodeAt(0));
  const file = new File([bytes], nombre, { type: "image/jpeg" });
  if (os() === "ios" && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (e) {
      if ((e as Error).name === "AbortError") return false; // cerró el menú
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
