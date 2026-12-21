import { describe, expect, it } from "vitest";
import { navegador } from "./instalar";

const IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const AND = "Mozilla/5.0 (Linux; Android 15; Pixel 8";

describe("navegador", () => {
  it("distingue Safari de Chrome en iPhone: los pasos no son los mismos", () => {
    expect(navegador(`${IOS} Version/26.0 Mobile/15E148 Safari/604.1`)).toBe("safari");
    expect(navegador(`${IOS} CriOS/143.0.7499.92 Mobile/15E148 Safari/604.1`)).toBe("chrome-ios");
  });
  it("Firefox y Edge de iPhone no son Safari aunque lo digan", () => {
    expect(navegador(`${IOS} FxiOS/145.0 Mobile/15E148 Safari/605.1.15`)).toBe("otro-ios");
    expect(navegador(`${IOS} Version/18.0 EdgiOS/143.0 Mobile/15E148 Safari/604.1`)).toBe("otro-ios");
  });
  // Desde ahí no se puede instalar nada: hay que mandarlos al navegador de verdad.
  it("reconoce el navegador de adentro de otra app", () => {
    expect(navegador(`${IOS} Mobile/15E148 Instagram 400.0.0`)).toBe("dentro");
    expect(navegador(`${IOS} GSA/390.0 Mobile/15E148 Safari/604.1`)).toBe("dentro");
    expect(navegador(`${AND}; wv) AppleWebKit/537.36 Version/4.0 Chrome/143.0 Mobile Safari/537.36`)).toBe("dentro");
  });
  it("Android: Chrome, Samsung y Firefox", () => {
    expect(navegador(`${AND}) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36`)).toBe("chrome");
    expect(navegador(`${AND}) AppleWebKit/537.36 SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36`)).toBe("samsung");
    expect(navegador("Mozilla/5.0 (Android 15; Mobile; rv:145.0) Gecko/145.0 Firefox/145.0")).toBe("firefox");
  });
});
