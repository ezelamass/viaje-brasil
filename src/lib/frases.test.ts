import { expect, it } from "vitest";
import { FRASES } from "../data/frases";
import { urlDe } from "./frases";

const todas = FRASES.flatMap((t) => t.frases);

it("hay 50 frases, sin ids repetidos y cada una con su audio", () => {
  expect(todas).toHaveLength(50);
  expect(new Set(todas.map((f) => f.id)).size).toBe(50);
  expect(todas.filter((f) => !urlDe(f.id)).map((f) => f.id)).toEqual([]);
});
