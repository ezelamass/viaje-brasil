// Dos fotos en una, como BeReal: la principal entera y la otra chica, encima, arriba a la derecha.

export const RATIO = 3 / 4;

/** El recorte centrado más grande de w×h con esa proporción (ancho / alto). */
export function recorte(w: number, h: number, ratio = RATIO) {
  const sw = Math.min(w, h * ratio);
  const sh = sw / ratio;
  return { x: (w - sw) / 2, y: (h - sh) / 2, w: sw, h: sh };
}

/** Dónde va la chica en una foto de W×H. En fracciones del ancho: igual en la foto, la miniatura y la pantalla. */
export function lugarChica(W: number) {
  const w = W * 0.3;
  const m = W * 0.035;
  return { x: W - w - m, y: m, w, h: w / RATIO, r: W * 0.045, borde: W * 0.008 };
}

/** Lo que se ve en el video en este momento, recortado a 3:4. `espejo`: la de adelante se ve espejada, y así queda. */
export function captura(v: HTMLVideoElement, espejo: boolean): HTMLCanvasElement {
  const r = recorte(v.videoWidth, v.videoHeight);
  const c = document.createElement("canvas");
  c.width = Math.round(Math.min(1080, r.w));
  c.height = Math.round(c.width / RATIO);
  const g = c.getContext("2d")!;
  if (espejo) {
    g.translate(c.width, 0);
    g.scale(-1, 1);
  }
  g.drawImage(v, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
  return c;
}

function pegar(grande: HTMLCanvasElement, chica: HTMLCanvasElement | null, W: number, H: number, calidad: number): string {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const r = recorte(grande.width, grande.height, W / H);
  g.drawImage(grande, r.x, r.y, r.w, r.h, 0, 0, W, H);
  if (chica) {
    const l = lugarChica(W);
    const caja = (extra: number) => {
      g.beginPath();
      if (g.roundRect) g.roundRect(l.x - extra, l.y - extra, l.w + 2 * extra, l.h + 2 * extra, l.r + extra);
      else g.rect(l.x - extra, l.y - extra, l.w + 2 * extra, l.h + 2 * extra); // Safari 15
    };
    caja(l.borde);
    g.fillStyle = "#0A2A5E";
    g.fill();
    g.save();
    caja(0);
    g.clip();
    g.drawImage(chica, l.x, l.y, l.w, l.h);
    g.restore();
  }
  const url = c.toDataURL("image/jpeg", calidad);
  // Sin memoria, el celular devuelve una imagen vacía en vez de avisar.
  if (!url.startsWith("data:image/jpeg;base64,") || url.length < 200) throw new Error("canvas_vacio");
  return url;
}

export type Foto = { photo: string; thumb: string };

/** La foto lista para subir y su miniatura cuadrada, las dos con la chica entera. */
export function armar(grande: HTMLCanvasElement, chica: HTMLCanvasElement | null): Foto {
  const { width: w, height: h } = grande;
  // Límite de la base: 600 000 caracteres.
  let photo = pegar(grande, chica, w, h, 0.78);
  if (photo.length > 560_000) photo = pegar(grande, chica, w, h, 0.6);
  if (photo.length > 560_000) photo = pegar(grande, chica, 750, 1000, 0.6);
  return { photo, thumb: pegar(grande, chica, 240, 240, 0.7) };
}
