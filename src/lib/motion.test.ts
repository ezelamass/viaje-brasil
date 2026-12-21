import { expect, it } from "vitest";
import { easeOut, tween } from "./motion";

it("la cifra arranca rápido y frena al llegar", () => {
  expect(tween(0, 100, 0)).toBe(0);
  expect(tween(0, 100, 1)).toBe(100);
  // a mitad de tiempo ya recorrió más de la mitad: la curva frena al final, no al principio
  expect(tween(0, 100, 0.5)).toBeGreaterThan(80);
  expect(easeOut(0.25)).toBeGreaterThan(0.25);
});

it("no se pasa del valor final ni antes del inicial", () => {
  expect(tween(10, 20, 2)).toBe(20);
  expect(tween(10, 20, -1)).toBe(10);
  expect(tween(50, 0, 1)).toBe(0);
});
