// Comprime una foto en el celular antes de subirla: una de 12 MP pesa 4 MB; así queda
// en ~150 KB (y la miniatura en ~10 KB), que sube con señal de playa.

async function load(file: File): Promise<ImageBitmap | HTMLImageElement> {
  // createImageBitmap respeta la orientación EXIF en los navegadores actuales.
  if ("createImageBitmap" in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      /* Safari viejo: cae al <img> */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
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
  return c.toDataURL("image/jpeg", quality);
}

/** `max`: lado largo en px. 1080 alcanza para una tarjeta; las historias van a pantalla completa (1440). */
export async function compress(file: File, max = 1080): Promise<{ photo: string; thumb: string }> {
  const img = await load(file);
  let photo = draw(img, max, false, 0.72);
  if (photo.length > 560_000 && max > 1080) photo = draw(img, 1080, false, 0.72);
  // Límite de la base: 600 000 caracteres. Si una foto muy cargada se pasa, se achica.
  if (photo.length > 560_000) photo = draw(img, 800, false, 0.62);
  const thumb = draw(img, 240, true, 0.7);
  if ("close" in img) img.close();
  return { photo, thumb };
}
