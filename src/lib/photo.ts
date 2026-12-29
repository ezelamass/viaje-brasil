// Comprime una foto en el celular antes de subirla: una de 12 MP pesa 4 MB; así queda
// en ~150 KB (y la miniatura en ~10 KB), que sube con señal de playa.

type Leida = { img: ImageBitmap | HTMLImageElement; soltar: () => void };

/**
 * Primero con <img>: el celular la achica al dibujarla. createImageBitmap abre la foto entera en memoria, y una
 * de 48 MP en iPhone ocupa casi 200 MB. El archivo se suelta recién después de dibujar: iPhone lo lee en ese momento.
 */
async function load(file: File): Promise<Leida> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((ok, no) => {
      img.onload = () => ok();
      img.onerror = () => no(new Error("img_error"));
      img.src = url;
    });
    if (!img.naturalWidth) throw new Error("img_vacia");
    return { img, soltar: () => URL.revokeObjectURL(url) };
  } catch (e) {
    URL.revokeObjectURL(url);
    if (!("createImageBitmap" in window)) throw e;
    const b = await createImageBitmap(file, { imageOrientation: "from-image" });
    return { img: b, soltar: () => b.close() };
  }
}

function draw(src: ImageBitmap | HTMLImageElement, max: number, square: boolean, quality: number): string {
  const w = src.width;
  const h = src.height;
  let sx = 0;
  let sy = 0;
  let sw = w;
  let sh = h;
  if (square) {
    const s = Math.min(w, h);
    sx = (w - s) / 2;
    sy = (h - s) / 2;
    sw = sh = s;
  }
  const k = Math.min(1, max / Math.max(sw, sh));
  const c = document.createElement("canvas");
  c.width = Math.round(sw * k);
  c.height = Math.round(sh * k);
  c.getContext("2d")!.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
  const url = c.toDataURL("image/jpeg", quality);
  // Sin memoria, el celular devuelve una imagen vacía en vez de avisar.
  if (!url.startsWith("data:image/jpeg;base64,") || url.length < 200) throw new Error("canvas_vacio");
  return url;
}

/** `max`: lado largo en px. 1080 alcanza para una tarjeta; las historias van a pantalla completa (1440). */
export async function compress(file: File, max = 1080): Promise<{ photo: string; thumb: string }> {
  const { img, soltar } = await load(file);
  try {
    let photo = draw(img, max, false, 0.72);
    if (photo.length > 560_000 && max > 1080) photo = draw(img, 1080, false, 0.72);
    // Límite de la base: 600 000 caracteres. Si una foto muy cargada se pasa, se achica.
    if (photo.length > 560_000) photo = draw(img, 800, false, 0.62);
    return { photo, thumb: draw(img, 240, true, 0.7) };
  } finally {
    soltar();
  }
}
