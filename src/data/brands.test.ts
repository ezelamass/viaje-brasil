import { expect, it } from "vitest";
import { brandOf } from "./brands";

it("reconoce la app por el dominio del link", () => {
  expect(brandOf("https://www.airbnb.com/l/ffh5Ep2e")).toBe("airbnb");
  expect(brandOf("https://www.airbnb.com.ar/rooms/1")).toBe("airbnb");
  expect(brandOf("https://drive.google.com/drive/folders/abc")).toBe("drive");
  expect(brandOf("https://maps.app.goo.gl/xyz")).toBe("maps");
  expect(brandOf("https://www.google.com/maps/search/?api=1&query=Campeche")).toBe("maps");
  expect(brandOf("https://www.instagram.com/reel/abc/")).toBe("instagram");
  expect(brandOf("https://vm.tiktok.com/x")).toBe("tiktok");
  expect(brandOf("https://youtu.be/x")).toBe("youtube");
  expect(brandOf("https://wa.me/5491100000000")).toBe("whatsapp");
});

it("lo que no reconoce no lleva logo (no se inventa uno)", () => {
  expect(brandOf("https://www.google.com/search?q=floripa")).toBeNull();
  expect(brandOf("https://fakeairbnb.com")).toBeNull();
  expect(brandOf("https://notyoutube.com")).toBeNull();
  expect(brandOf("no es un link")).toBeNull();
  expect(brandOf(null)).toBeNull();
});
