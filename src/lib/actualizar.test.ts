import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("virtual:pwa-register", () => ({ registerSW: vi.fn() }));
import { cuidarArchivos, ocupada } from "./actualizar";
import { espera } from "../data/supabase";

beforeEach(() => {
  document.body.innerHTML = "";
});
describe("actualizarse sin borrar nada", () => {
  it("espera si hay algo abierto o se está escribiendo", () => {
    expect(ocupada()).toBe(false);
    document.body.innerHTML = '<div role="dialog"></div>';
    expect(ocupada()).toBe(true);
    document.body.innerHTML = "<input />";
    expect(ocupada()).toBe(false);
    document.querySelector("input")!.focus();
    expect(ocupada()).toBe(true);
  });
  it("espera en una partida y con un campo suelto a medio escribir", () => {
    document.body.innerHTML = "<span data-ocupada hidden></span>";
    expect(ocupada()).toBe(true);
    document.body.innerHTML = '<input data-borrador value="  " />';
    expect(ocupada()).toBe(false);
    document.querySelector("input")!.value = "arroz";
    expect(ocupada()).toBe(true);
  });
  it("espera mientras se elige una foto y mientras se prepara; si se arrepiente, no", () => {
    cuidarArchivos();
    document.body.innerHTML = '<input type="file" />';
    const i = document.querySelector("input")!;
    i.click();
    expect(ocupada()).toBe(true);
    i.dispatchEvent(new Event("cancel", { bubbles: true }));
    expect(ocupada()).toBe(false);
    i.dispatchEvent(new Event("change", { bubbles: true }));
    expect(ocupada()).toBe(true);
  });
  it("una foto tiene más tiempo para subir que un texto", () => {
    expect(espera(200, false)).toBeLessThan(13_000);
    expect(espera(350_000, false)).toBeGreaterThan(60_000);
    expect(espera(600_000, false)).toBe(75_000);
  });
});
