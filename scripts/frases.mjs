// Graba los audios de src/data/frases.ts que falten: node --experimental-strip-types scripts/frases.mjs
// Necesita ffmpeg y OPENAI_API_KEY. Para regrabar una frase, borrar su mp3.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { FRASES } from "../src/data/frases.ts";

const dir = new URL("../src/assets/frases/", import.meta.url).pathname;
mkdirSync(dir, { recursive: true });
const faltan = FRASES.flatMap((t) => t.frases).filter((f) => !existsSync(`${dir}${f.id}.mp3`));

async function grabar({ id, pt }) {
  const r = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: "gpt-4o-mini-tts",
      voice: "coral",
      input: pt,
      instructions: "Fale em português do Brasil, com sotaque brasileiro nativo. Tom simpático e natural, dicção clara, ritmo um pouco pausado, para quem está aprendendo.",
      response_format: "wav",
    }),
  });
  if (!r.ok) throw new Error(`${id}: ${r.status} ${await r.text()}`);
  const wav = `${dir}${id}.wav`;
  writeFileSync(wav, Buffer.from(await r.arrayBuffer()));
  // Sin silencio en las puntas, mismo volumen en todas y liviano.
  const corte = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05";
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", wav, "-af", `${corte},areverse,${corte},areverse,loudnorm=I=-16:TP=-1.5`, "-ac", "1", "-ar", "24000", "-b:a", "48k", `${dir}${id}.mp3`]);
  rmSync(wav);
}

while (faltan.length) await Promise.all(faltan.splice(0, 8).map(grabar));
