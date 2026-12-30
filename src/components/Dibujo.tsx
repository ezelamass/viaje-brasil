import { DIBUJOS } from "../data/dibujos";

/** Un dibujo de public/dibujos. Sin `alt` es adorno. */
export default function Dibujo({ n, size = 40, nombrar, className }: { n: string; size?: number | string; nombrar?: boolean; className?: string }) {
  return <img className={className} src={`/dibujos/${n}.svg`} alt={nombrar ? (DIBUJOS[n] ?? "") : ""} draggable={false} style={{ width: size, height: size, flex: "none", display: "block" }} />;
}
