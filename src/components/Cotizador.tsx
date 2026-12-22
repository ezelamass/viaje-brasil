import { useState } from "react";
import { useRate } from "../data/hooks";
import { Num } from "./ui";
import { ars, parseAmount, rateLabel } from "../lib/money";

const dec = (n: number) => n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Banner del inicio: monto en reales → pesos, con 1 REAL = X ARS. */
export default function Cotizador() {
  const { arsPerBrl, live } = useRate();
  const [raw, setRaw] = useState("100");
  const cents = parseAmount(raw) ?? 0;
  const time = live ? new Date(live.updatedAt).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false }) : null;
  return (
    <section className="cot" aria-label="Cotizador">
      <div className="row between">
        <span className="label" style={{ color: "inherit", opacity: 0.85 }}>Cotizador</span>
        <span className="rate">{arsPerBrl ? `1 REAL = ${rateLabel(arsPerBrl)} ARS` : "Sin cotización"}</span>
      </div>
      <div className="row" style={{ gap: 10 }}>
        <label style={{ flex: 1, position: "relative" }}>
          <span style={{ position: "absolute", left: 14, top: 16, font: "800 17px Inter,sans-serif", color: "var(--acc)" }} aria-hidden="true">R$</span>
          <input inputMode="decimal" value={raw} onChange={(e) => setRaw(e.target.value)} onFocus={(e) => e.target.select()} aria-label="Monto en reales" />
        </label>
        <div style={{ flex: 1, textAlign: "right", minWidth: 0 }}>
          <div className="hd" style={{ fontSize: 24, lineHeight: 1, overflowWrap: "anywhere" }} aria-live="polite">
            {arsPerBrl ? <Num value={Math.round(cents * arsPerBrl)} format={(n) => ars(Math.round(n))} ms={350} /> : "—"}
          </div>
          <div style={{ fontSize: 12, opacity: 0.8, marginTop: 4 }}>pesos</div>
        </div>
      </div>
      <div style={{ fontSize: 12, opacity: 0.8 }}>
        {live
          ? live.fuente === "ARQ"
            ? `Pagando con Pix en ARQ · ${time}`
            : `Dólar cripto $ ${dec(live.usdArs)} ÷ ${dec(live.brlPerUsd)} · ${time}`
          : "Última cotización guardada"}
      </div>
    </section>
  );
}
