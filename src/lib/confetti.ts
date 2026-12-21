// Festejo con los colores de la bandera: rombos amarillos, círculos azules, tiras verdes y blancas.
// Solo transform y opacity, con la Web Animations API; con movimiento reducido no hace nada.
import { haptic, reduced } from "./motion";

const COLORS = ["#FFDF00", "#00843D", "#1351B4", "#FFFFFF", "#FFDF00", "#00843D"];
const SHAPES = ["rombo", "sol", "tira"] as const;

/** Lanza confetti desde un punto (por defecto, el centro de abajo de la pantalla). */
export function celebrate(from?: { x: number; y: number }, n = 36) {
  haptic([12, 40, 18]);
  if (reduced() || typeof document === "undefined") return;
  const host = document.querySelector(".app") ?? document.body;
  const box = host.getBoundingClientRect();
  const ox = from ? from.x - box.left : box.width / 2;
  const oy = from ? from.y - box.top : box.height - 120;
  const layer = document.createElement("div");
  layer.className = "confetti";
  layer.setAttribute("aria-hidden", "true");
  host.appendChild(layer);
  let alive = n;
  for (let i = 0; i < n; i++) {
    const el = document.createElement("i");
    const shape = SHAPES[i % SHAPES.length];
    el.className = `cf ${shape}`;
    el.style.background = COLORS[i % COLORS.length];
    el.style.left = `${ox}px`;
    el.style.top = `${oy}px`;
    layer.appendChild(el);
    const ang = (-90 + (Math.random() - 0.5) * 110) * (Math.PI / 180);
    const v = 260 + Math.random() * 260;
    const dx = Math.cos(ang) * v;
    const dy = Math.sin(ang) * v;
    const rot = (Math.random() - 0.5) * 900;
    const dur = 1100 + Math.random() * 700;
    el.animate(
      [
        { transform: "translate(-50%,-50%) scale(.4) rotate(0deg)", opacity: 1 },
        { transform: `translate(calc(-50% + ${dx * 0.8}px), calc(-50% + ${dy}px)) scale(1) rotate(${rot / 2}deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 420}px)) scale(.9) rotate(${rot}deg)`, opacity: 0 },
      ],
      { duration: dur, easing: "cubic-bezier(.2,.7,.4,1)", fill: "forwards" },
    ).onfinish = () => {
      el.remove();
      if (--alive === 0) layer.remove();
    };
  }
}
