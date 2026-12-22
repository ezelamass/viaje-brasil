// Las cuentas del viaje: cuánto te toca, cómo viene cada uno y, cuando cierran, quién le pasa a quién.
import { useRef, useState } from "react";
import { ArrowRight, ArrowUpFromLine, Check, Copy, FileCheck, Gift, Lock, Users, WifiOff } from "lucide-react";
import { errorText, useCerrarGastos, useComprobante, useCuentas, useDesmarcarPago, useExpenses, useMarcarPago, useReabrirGastos } from "../data/hooks";
import { MEMBER_IDS, nameOf } from "../data/roster";
import type { Pago } from "../data/types";
import { settle } from "../lib/balances";
import { celebrate } from "../lib/confetti";
import { long, todayISO } from "../lib/days";
import { brl, pesos } from "../lib/money";
import { compress } from "../lib/photo";
import { useApp } from "../state";
import { MemberChip, Num, Sheet } from "./ui";

const Aviso = ({ children }: { children: string }) => (
  <div className="err" role="alert">
    <WifiOff aria-hidden="true" />
    {children}
  </div>
);

/** Arriba de Gastos: tu saldo en pesos, y de dónde sale. */
export function TusCuentas() {
  const { me } = useApp();
  const c = useCuentas();
  const n = useExpenses().data?.length ?? 0;
  const cerrar = useCerrarGastos();
  const [ver, setVer] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const yo = me ? c.filas[me] : undefined;
  if (!yo) return null;
  const p = c.pesos?.[me!] ?? null;
  const signo = p ?? yo.saldo;
  const adelantos = c.pagos.some((x) => x.pagado_at && (x.de === me || x.para === me));
  const vencido = !!c.cierran && todayISO() >= c.cierran;
  return (
    <section className="card" style={{ gap: 12, padding: 16 }} aria-label="Tus cuentas">
      <div className="col" style={{ alignItems: "center", gap: 4 }}>
        <span className="label">{c.cerrado ? (signo > 0 ? "Te falta cobrar" : signo < 0 ? "Te falta pagar" : "Estás al día") : signo > 0 ? "Te deben" : signo < 0 ? "Debés" : "Estás al día"}</span>
        <span className="big" style={{ whiteSpace: "nowrap" }} aria-live="polite">
          {p != null ? <Num value={Math.abs(p)} format={(v) => pesos(Math.round(v))} /> : brl(Math.abs(yo.saldo))}
        </span>
        {p != null && signo !== 0 && <span className="mut" style={{ fontSize: 13, textAlign: "center" }}>{adelantos && !c.cerrado ? "Con lo ya pagado. " : ""}Cada gasto, a la cotización de cuando se cargó</span>}
      </div>
      <div className="cta-3">
        <div>
          <span className="label">Pagaste</span>
          <b>{brl(yo.pago)}</b>
        </div>
        <div>
          <span className="label">Te toca</span>
          <b>{brl(yo.toca)}</b>
        </div>
        <div>
          <span className="label">Entre todos</span>
          <b>{brl(c.total)}</b>
        </div>
      </div>
      <button className="btn btn-gh" style={{ height: 46, fontSize: 15 }} onClick={() => setVer(true)}>
        <Users aria-hidden="true" />
        Cuentas de todos
      </button>
      {c.reabierto ? (
        <>
          <div className="mut" style={{ fontSize: 13, textAlign: "center" }}>Las cuentas están reabiertas. Carguen lo que falta y ciérrenlas.</div>
          {err && <Aviso>{err}</Aviso>}
          <button className="btn" style={{ height: 46, fontSize: 15 }} disabled={cerrar.isPending} onClick={() => { setErr(null); cerrar.mutate({ auto: false }, { onError: (e) => setErr(errorText(e)) }); }}>
            <Lock aria-hidden="true" />
            Cerrar las cuentas
          </button>
        </>
      ) : (
        !c.cerrado && c.cierran && (
          <div className="mut" style={{ fontSize: 13, textAlign: "center" }}>
            {vencido ? "Las cuentas se cierran apenas alguien abre la app con señal." : `Cierran solas el ${long(c.cierran).toLowerCase()}. Hasta ahí, cargá todo${n ? "" : " lo que pagues"}.`}
          </div>
        )
      )}
      {ver && <CuentasSheet onClose={() => setVer(false)} />}
    </section>
  );
}

function CuentasSheet({ onClose }: { onClose: () => void }) {
  const { me } = useApp();
  const c = useCuentas();
  const orden = [...MEMBER_IDS].sort((a, b) => c.filas[b].saldo - c.filas[a].saldo || a.localeCompare(b));
  const transf = !c.cerrado && c.pesos ? settle(c.pesos) : [];
  const conValor = c.premios.filter((p) => p.amount_brl_cents);
  const sinValor = c.premios.length - conValor.length;
  return (
    <Sheet label="Cuentas de todos" onClose={onClose}>
      <div className="row between">
        <span className="hd" style={{ fontSize: 21 }}>Cuentas de todos</span>
        <span className="pill">{brl(c.total)}</span>
      </div>
      <table className="cta-t">
        <thead>
          <tr>
            <th scope="col"><span className="sr">Quién</span></th>
            <th scope="col">Pagó</th>
            <th scope="col">Le toca</th>
            <th scope="col">Diferencia</th>
          </tr>
        </thead>
        <tbody>
          {orden.map((id) => {
            const f = c.filas[id];
            return (
              <tr key={id} className={id === me ? "me" : undefined}>
                <th scope="row">{nameOf(id)}</th>
                <td>{brl(f.pago).slice(3)}</td>
                <td>{brl(f.toca).slice(3)}</td>
                <td style={{ fontWeight: 800, color: f.saldo > 0 ? "var(--acc)" : f.saldo < 0 ? "var(--err-ink)" : undefined }}>
                  {f.saldo > 0 ? "+" : f.saldo < 0 ? "−" : ""}
                  {brl(Math.abs(f.saldo)).slice(3)}
                  {/* Signo propio: con otra cotización o algo ya pagado, puede no ser el de los reales. */}
                  {c.pesos && <small style={{ color: c.pesos[id] > 0 ? "var(--acc)" : c.pesos[id] < 0 ? "var(--err-ink)" : undefined }}>{c.pesos[id] > 0 ? "+" : c.pesos[id] < 0 ? "−" : ""}{pesos(Math.abs(c.pesos[id]))}</small>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <span className="mut" style={{ fontSize: 13 }}>{c.cerrado ? "Abajo, en pesos, lo que falta transferir." : "En reales y, abajo, en pesos: cada gasto a la cotización de cuando se cargó."} «Le toca» es su parte de cada gasto en el que entra.</span>
      {conValor.length > 0 && (
        <div className="col" style={{ gap: 0 }}>
          <div className="label">Premios, ya descontados</div>
          {conValor.map((p) => (
            <div key={p.id} className="row" style={{ gap: 8, minHeight: 36, fontSize: 14 }}>
              <Gift size={16} aria-hidden="true" />
              <span style={{ flex: 1, minWidth: 0 }}>{nameOf(p.member)}: {p.title}</span>
              <b style={{ whiteSpace: "nowrap" }}>−{brl(p.amount_brl_cents!)}</b>
            </div>
          ))}
          <span className="mut" style={{ fontSize: 13 }}>Lo cubren los otros {MEMBER_IDS.length - 1} en partes iguales.</span>
        </div>
      )}
      {sinValor > 0 && <span className="mut" style={{ fontSize: 13 }}>{sinValor === 1 ? "Hay un premio" : `Hay ${sinValor} premios`} sin valor: no se {sinValor === 1 ? "descuenta" : "descuentan"} hasta ponérselo.</span>}
      {transf.length > 0 && (
        <div className="col" style={{ gap: 0 }}>
          <div className="label">Si cerrara hoy</div>
          {transf.map((t) => (
            <div key={`${t.from}>${t.to}`} className="row" style={{ gap: 6, minHeight: 34, fontSize: 14 }}>
              <span>{nameOf(t.from)}</span>
              <ArrowRight size={15} className="mut" aria-label="le pasa a" />
              <span style={{ flex: 1 }}>{nameOf(t.to)}</span>
              <b style={{ whiteSpace: "nowrap" }}>{pesos(t.amount)}</b>
            </div>
          ))}
        </div>
      )}
    </Sheet>
  );
}

/** Cuentas cerradas: quién le pasa a quién, con comprobante. */
export function Pagos() {
  const { me, showToast } = useApp();
  const c = useCuentas();
  const reabrir = useReabrirGastos();
  const [abierto, setAbierto] = useState<string | null>(null);
  const [falta, setFalta] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const hechos = c.pagos.filter((p) => p.pagado_at).length;
  const mios = c.pagos.filter((p) => p.de === me || p.para === me).sort((a, b) => Number(!!a.pagado_at) - Number(!!b.pagado_at)); // lo pendiente, primero
  const resto = c.pagos.filter((p) => p.de !== me && p.para !== me);
  const pago = c.pagos.find((p) => p.id === abierto);
  if (c.esperando) return <section className="card" style={{ padding: 16 }}><span className="mut">Cargando los pagos…</span></section>;
  return (
    <section className="card" style={{ gap: 12, padding: 16 }} aria-label="Quién le pasa a quién">
      <div className="row between">
        <span className="hd" style={{ fontSize: 20 }}>{c.pagos.length > 0 && hechos === c.pagos.length ? "Todo saldado" : "Quién le pasa a quién"}</span>
        {c.pagos.length > 0 && <span className="pill">{hechos} de {c.pagos.length}</span>}
      </div>
      {!c.pagos.length && <span className="mut">Nadie debe nada.</span>}
      {mios.map((p) => <MiPago key={p.id} p={p} onPagar={() => setAbierto(p.id)} />)}
      {c.pagos.length > 0 && !mios.length && <span className="mut" style={{ fontSize: 14 }}>Vos quedaste a mano.</span>}
      {resto.length > 0 && (
        <div className="col" style={{ gap: 0 }}>
          <div className="label">Del resto</div>
          {resto.map((p) => (
            <div key={p.id} className="row" style={{ gap: 6, minHeight: 40, fontSize: 14 }}>
              <span style={{ flex: 1, minWidth: 0 }}>{nameOf(p.de)} <ArrowRight size={14} className="mut" aria-label="le pasa a" style={{ display: "inline", verticalAlign: "-2px" }} /> {nameOf(p.para)}</span>
              <b style={{ whiteSpace: "nowrap" }}>{pesos(p.ars)}</b>
              {p.pagado_at ? <Check size={20} style={{ color: "var(--acc)" }} aria-label="pagado" /> : <span className="mut" style={{ fontSize: 13 }}>falta</span>}
            </div>
          ))}
        </div>
      )}
      <button className="pill" style={{ alignSelf: "center", height: 36 }} onClick={() => { setErr(null); setFalta(true); }}>
        Falta un gasto
      </button>
      {pago && <PagarSheet p={pago} onClose={() => setAbierto(null)} />}
      {falta && (
        <Sheet label="Reabrir las cuentas" onClose={() => setFalta(false)}>
          <div className="hd" style={{ fontSize: 21 }}>¿Reabrir las cuentas?</div>
          <p style={{ margin: 0 }}>
            Se reabren para todos y los montos pendientes se calculan de nuevo al cerrar.
            {hechos > 0 && ` Lo que ya se pagó queda anotado y se descuenta.`} Avisá en el grupo que nadie transfiera hasta entonces.
          </p>
          {hechos < c.pagos.length && <p style={{ margin: 0, fontWeight: 700 }}>¿Alguien ya transfirió y no lo marcó? Que lo marque antes: si no, se lo vuelve a cobrar.</p>}
          {err && <Aviso>{err}</Aviso>}
          <div className="row" style={{ gap: 8 }}>
            <button className="btn btn-gh" style={{ flex: 1 }} onClick={() => setFalta(false)}>No</button>
            <button
              className="btn"
              style={{ flex: 2 }}
              disabled={reabrir.isPending}
              onClick={() => reabrir.mutate(undefined, { onSuccess: () => { setFalta(false); showToast("Cuentas reabiertas"); }, onError: (e) => setErr(errorText(e)) })}
            >
              Reabrir
            </button>
          </div>
        </Sheet>
      )}
    </section>
  );
}

function MiPago({ p, onPagar }: { p: Pago; onPagar: () => void }) {
  const { me, showToast } = useApp();
  const marcar = useMarcarPago();
  const desmarcar = useDesmarcarPago();
  const [verlo, setVerlo] = useState(false);
  const pago = p.de === me;
  const otro = nameOf(pago ? p.para : p.de);
  const fallo = (e: unknown) => showToast(errorText(e));
  const copiar = () => navigator.clipboard.writeText(String(p.ars)).then(() => showToast("Monto copiado"), () => showToast(`Son ${p.ars}`));
  return (
    <div className="cta-p" data-ok={!!p.pagado_at}>
      <div className="row" style={{ gap: 10 }}>
        <MemberChip id={pago ? p.para : p.de} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700 }}>{p.pagado_at ? (pago ? `Le pagaste a ${otro}` : `${otro} te pagó`) : pago ? `Pasale a ${otro}` : `${otro} te tiene que pasar`}</div>
          <div className="hd" style={{ fontSize: 20 }}>{pesos(p.ars)}</div>
        </div>
        {p.pagado_at ? (
          <Check size={26} style={{ color: "var(--acc)" }} aria-label="pagado" />
        ) : (
          pago && (
            <button className="pill" style={{ height: 40 }} onClick={copiar} aria-label={`Copiar el monto para ${otro}`}>
              <Copy aria-hidden="true" />
              Copiar
            </button>
          )
        )}
      </div>
      {p.pagado_at ? (
        <div className="row wrap" style={{ gap: 6 }}>
          {p.con_comprobante ? (
            <button className="pill" style={{ height: 36 }} onClick={() => setVerlo(true)}>
              <FileCheck aria-hidden="true" />
              Comprobante
            </button>
          ) : (
            pago && (
              <button className="pill" style={{ height: 36 }} onClick={onPagar}>
                <ArrowUpFromLine aria-hidden="true" />
                Sumar comprobante
              </button>
            )
          )}
          <button className="pill" style={{ height: 36, background: "var(--sur)" }} disabled={desmarcar.isPending} onClick={() => desmarcar.mutate({ id: p.id, quien: me! }, { onError: fallo })}>
            {pago ? "No lo pagué" : "No me llegó"}
          </button>
        </div>
      ) : pago ? (
        <button className="btn" style={{ height: 48, fontSize: 15 }} onClick={onPagar}>
          Ya le pagué
        </button>
      ) : (
        <button className="btn btn-gh" style={{ height: 46, fontSize: 15 }} disabled={marcar.isPending} onClick={() => marcar.mutate({ id: p.id, quien: me! }, { onSuccess: () => celebrate(), onError: fallo })}>
          Ya me pagó
        </button>
      )}
      {verlo && <ComprobanteSheet p={p} onClose={() => setVerlo(false)} />}
    </div>
  );
}

function PagarSheet({ p, onClose }: { p: Pago; onClose: () => void }) {
  const { me, showToast } = useApp();
  const marcar = useMarcarPago();
  const input = useRef<HTMLInputElement>(null);
  const [foto, setFoto] = useState<string | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const otro = nameOf(p.para);
  const elegir = async (f: File | undefined) => {
    if (!f) return;
    setErr(null);
    setLeyendo(true);
    try {
      setFoto((await compress(f, 1440)).photo);
    } catch {
      setErr("No se pudo leer. Subí una captura de pantalla del comprobante.");
    } finally {
      setLeyendo(false);
      if (input.current) input.current.value = "";
    }
  };
  const guardar = async (conFoto: boolean) => {
    setErr(null);
    try {
      await marcar.mutateAsync({ id: p.id, quien: me!, foto: conFoto ? foto : null });
      onClose();
      celebrate();
      showToast(`Anotado: le pagaste ${pesos(p.ars)} a ${otro}`);
    } catch (e) {
      setErr(errorText(e));
    }
  };
  return (
    <Sheet label="Marcar como pagado" onClose={onClose}>
      <div className="hd" style={{ fontSize: 21 }}>{pesos(p.ars)} a {otro}</div>
      {err && <Aviso>{err}</Aviso>}
      {foto && <img src={foto} alt="Comprobante" className="cta-img" style={{ maxHeight: "34vh" }} />}
      <label className={`btn ${foto ? "btn-gh" : ""} ${leyendo ? "is-busy" : ""}`} style={{ cursor: "pointer" }}>
        <ArrowUpFromLine aria-hidden="true" />
        {leyendo ? "Preparando…" : foto ? "Elegir otro" : "Subir comprobante"}
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => elegir(e.target.files?.[0])} />
      </label>
      <span className="mut" style={{ fontSize: 13 }}>Una captura alcanza. Tapá el CBU y el DNI: con el monto y la fecha está bien. La app se lo muestra solo a {otro} y a vos.</span>
      {foto ? (
        <button className="btn" disabled={marcar.isPending} onClick={() => guardar(true)}>
          <Check aria-hidden="true" />
          {marcar.isPending ? "Subiendo…" : p.pagado_at ? "Guardar comprobante" : "Marcar como pagado"}
        </button>
      ) : (
        !p.pagado_at && (
          <button className="btn btn-gh" disabled={marcar.isPending} onClick={() => guardar(false)}>
            Pagué sin comprobante
          </button>
        )
      )}
    </Sheet>
  );
}

function ComprobanteSheet({ p, onClose }: { p: Pago; onClose: () => void }) {
  const { me } = useApp();
  const q = useComprobante(p, me!);
  return (
    <Sheet label="Comprobante" onClose={onClose}>
      <div className="row between">
        <span className="hd" style={{ fontSize: 21 }}>{nameOf(p.de)} a {nameOf(p.para)}</span>
        <span className="pill">{pesos(p.ars)}</span>
      </div>
      {q.data ? <img src={q.data} alt={`Comprobante de ${nameOf(p.de)}`} className="cta-img" /> : <span className="mut">{q.isError ? "Sin señal. Probá de nuevo." : q.isPending ? "Cargando…" : "No está el comprobante."}</span>}
    </Sheet>
  );
}
