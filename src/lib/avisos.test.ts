import { describe, expect, it } from "vitest";
import { bytes } from "./avisos";

describe("avisos", () => {
  // Si la clave se corta o se copia mal, el celular se anota igual y los avisos no llegan nunca.
  it("la clave pública son 65 bytes de una curva P-256 sin comprimir", async () => {
    const src = (await import("./avisos.ts?raw")).default as string;
    const k = bytes(/PUBLICA = "([^"]+)"/.exec(src)![1]);
    expect(k.length).toBe(65);
    expect(k[0]).toBe(4);
  });
});
