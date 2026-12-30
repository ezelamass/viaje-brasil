// Saca los dibujos de los juegos de Fluent Emoji (Microsoft, licencia MIT) a public/dibujos.
// Uso: npm pack @iconify-json/fluent-emoji-flat, descomprimir y: node scripts/dibujos.mjs <ruta a icons.json>
import fs from "node:fs";
import { DIBUJOS, EXTRAS } from "../src/data/dibujos.ts";
const { icons, width = 32, height = 32 } = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
fs.rmSync("public/dibujos", { recursive: true, force: true });
fs.mkdirSync("public/dibujos", { recursive: true });
for (const n of new Set([...Object.keys(DIBUJOS), ...EXTRAS])) {
  const i = icons[n];
  if (!i) throw new Error(`No está ${n}`);
  fs.writeFileSync(`public/dibujos/${n}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${i.width ?? width} ${i.height ?? height}">${i.body}</svg>`);
}
