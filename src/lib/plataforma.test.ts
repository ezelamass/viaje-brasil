import { describe, expect, it } from "vitest";
import { os } from "./plataforma";

describe("plataforma", () => {
  it("reconoce Android aunque diga Mobile Safari", () => {
    expect(os("Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36", 5)).toBe("android");
  });
  it("reconoce iPhone, también con Chrome (CriOS)", () => {
    expect(os("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 CriOS/131.0 Mobile/15E148 Safari/604.1", 5)).toBe("ios");
  });
  // iPadOS se hace pasar por Mac: sin esto un iPad vería los dos botones.
  it("reconoce iPad que dice ser Mac por la pantalla táctil", () => {
    expect(os("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15", 5)).toBe("ios");
    expect(os("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15", 0)).toBe("otro");
  });
});
