import { useMemo, useRef, useState } from "react";
import { ArrowUpFromLine, Camera, Check, ChevronRight, X } from "lucide-react";
import { Header, MemberChip, Sheet, uid } from "../components/ui";
import { errorText, useCompleteReto, useDays, useRetoFoto, useRetos, useUndoReto } from "../data/hooks";
import { MEMBER_IDS, nameOf, teamOf } from "../data/roster";
import { long, short, todayISO } from "../lib/days";
import { compress } from "../lib/photo";
import { celebrate } from "../lib/confetti";
import { doneBy, pairOf, RETO_POINTS, retoOf, schedule, type Pair, type RetoRow } from "../lib/retos";
import { useApp } from "../state";

/** El programa de desafíos de todo el viaje, igual en todos los celulares. */
export function useSchedule() {
  const days = useDays().data;
  return useMemo(() => schedule((days ?? []).map((d) => d.day), MEMBER_IDS, teamOf), [days]);
}

/** Tarjeta de Hoy: mi desafío y mi dupla. */
export function RetoCard({ onOpen }: { onOpen?: () => void }) {
  const { me } = useApp();
  const today = todayISO();
  const plan = useSchedule();
  const retos = useRetos().data ?? [];
  const mine = me ? pairOf(plan.get(today), me) : undefined;
  if (!me || !mine) return null;
  const done = doneBy(retos, today, me, mine.partner);
  return (
    <section className={`card reto ${done ? "ok" : ""}`} aria-label="Desafío de hoy">
      <div className="row between">
        <span className="label" style={{ color: "inherit", opacity: 0.8 }}>Desafío de hoy · +{RETO_POINTS} c/u</span>
        {onOpen && (
          <button className="pill" onClick={onOpen} style={{ height: 30 }}>
            Ver todos
            <ChevronRight aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="row" style={{ alignItems: "flex-start" }}>
        <div className="duo" aria-hidden="true">
          <MemberChip id={me} size="" />
          <MemberChip id={mine.partner} size="" />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="hd" style={{ fontSize: 17, lineHeight: 1.25 }}>
            Foto con {nameOf(mine.partner)} {mine.reto.text}
          </div>
        </div>
      </div>
      {done ? <Done row={done} me={me} /> : <Upload me={me} partner={mine.partner} day={today} slug={mine.reto.slug} />}
    </section>
  );
}

function Done({ row, me }: { row: RetoRow; me: string }) {
  return (
    <div className="row" style={{ gap: 10 }}>
      <img src={row.thumb} alt="" className="thumb" />
      <div style={{ flex: 1, fontWeight: 700 }}>
        <span className="row" style={{ gap: 6 }}>
          <Check size={18} strokeWidth={3} aria-hidden="true" />
          Cumplido
        </span>
        <span style={{ fontWeight: 500, fontSize: 13, opacity: 0.85 }}>{row.member === me ? "Subiste la foto" : `La subió ${nameOf(row.member)}`} · +{RETO_POINTS} a cada uno</span>
      </div>
    </div>
  );
}

/** Elegir foto → vista previa → publicar. La foto se achica en el celular antes de subir. */
function Upload({ me, partner, day, slug }: { me: string; partner: string; day: string; slug: string }) {
  const input = useRef<HTMLInputElement>(null);
  const cam = useRef<HTMLInputElement>(null);
  // Los ids se fijan con la foto, no con cada toque de «Publicar»: si la foto se guardó y los
  // puntos no (señal mala), reintentar reusa la misma fila y completa los puntos en vez de chocar.
  const [shot, setShot] = useState<{ photo: string; thumb: string; id: string; partnerWin: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const done = useCompleteReto();
  const undo = useUndoReto();
  const { showToast } = useApp();

  const pick = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    setErr(null);
    try {
      setShot({ ...(await compress(f)), id: uid(), partnerWin: uid() });
    } catch {
      setErr("No se pudo leer la foto. Probá con otra.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
      if (cam.current) cam.current.value = "";
    }
  };

  const publish = async () => {
    if (!shot) return;
    const ids = { id: shot.id, partnerWin: shot.partnerWin };
    setErr(null);
    try {
      await done.mutateAsync({ ...ids, day, member: me, partner, slug, photo: shot.photo, thumb: shot.thumb });
      setShot(null);
      celebrate();
      showToast(`Desafío cumplido: +${RETO_POINTS} para vos y ${nameOf(partner)}`, () => undo.mutate(ids));
    } catch (e) {
      setErr(errorText(e));
    }
  };

  return (
    <>
      <div className="row" style={{ gap: 8 }}>
        <label className={`btn ${busy ? "is-busy" : ""}`} style={{ height: 50, cursor: "pointer", flex: 3 }}>
          <Camera aria-hidden="true" />
          {busy ? "Preparando…" : "Sacar foto"}
          <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        <label className="btn btn-gh" style={{ height: 50, cursor: "pointer", flex: 2, padding: "0 12px" }} aria-label="Subir una foto del celular">
          <ArrowUpFromLine aria-hidden="true" />
          Subir
          <input ref={input} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
        </label>
      </div>
      <div className="mut" style={{ fontSize: 12.5, textAlign: "center", marginTop: -2 }}>Se sube acá mismo y el desafío queda cumplido al publicarla.</div>
      {err && !shot && <div className="err">{err}</div>}
      {shot && (
        <Sheet label="Publicar desafío" onClose={() => setShot(null)}>
          <img src={shot.photo} alt="Tu foto" className="preview" />
          <p style={{ margin: 0, fontSize: 14 }}>
            Suma <b>+{RETO_POINTS}</b> para vos y para <b>{nameOf(partner)}</b>. La ve todo el grupo.
          </p>
          {err && <div className="err">{err}</div>}
          <div className="row" style={{ gap: 8 }}>
            <button className="btn btn-gh" style={{ flex: 1 }} onClick={() => input.current?.click()} type="button">
              Otra
            </button>
            <button className="btn" style={{ flex: 2 }} onClick={publish} disabled={done.isPending} type="button">
              {done.isPending ? "Subiendo…" : "Publicar"}
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}

/** Todas las duplas de hoy y las fotos del viaje. */
export default function Desafios({ back }: { back: () => void }) {
  const { me } = useApp();
  const today = todayISO();
  const plan = useSchedule();
  const retos = useRetos();
  const rows = retos.data ?? [];
  const [open, setOpen] = useState<RetoRow | null>(null);
  const pairs = plan.get(today) ?? [];
  const byDay = [...new Set(rows.map((r) => r.day))].sort().reverse();

  return (
    <>
      <Header kicker={long(today)} title="Desafíos" back={back} />
      <main className="body stg">
        <RetoCard />
        <p className="mut" style={{ margin: "0 2px", fontSize: 13.5, lineHeight: 1.45 }}>
          Cada día el grupo se arma en duplas de equipos distintos, con un desafío por dupla. Una foto de los dos lo cumple: <b>+{RETO_POINTS} a cada uno</b> en la tabla individual.
        </p>
        {pairs.length > 0 && (
          <>
            <h2 className="hd sec">Las duplas de hoy</h2>
            <div className="card" style={{ padding: "4px 14px", gap: 0 }}>
              {pairs.map((p) => (
                <PairRow key={p.a} p={p} row={doneBy(rows, today, p.a, p.b)} me={me} onOpen={setOpen} />
              ))}
            </div>
          </>
        )}
        <h2 className="hd sec">Fotos del viaje</h2>
        {!byDay.length && <div className="mut" style={{ fontSize: 14, margin: "0 2px" }}>Todavía no hay fotos. La primera dupla que cumpla aparece acá.</div>}
        {byDay.map((d) => (
          <section key={d} className="col" aria-label={short(d)}>
            <span className="label">{long(d)}</span>
            <div className="gal">
              {rows
                .filter((r) => r.day === d)
                .map((r) => (
                  <button key={r.id} onClick={() => setOpen(r)} aria-label={`${nameOf(r.member)} y ${nameOf(r.partner)}: ${retoOf(r.slug)?.text ?? ""}`}>
                    <img src={r.thumb} alt="" />
                  </button>
                ))}
            </div>
          </section>
        ))}
      </main>
      {open && <Viewer row={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function PairRow({ p, row, me, onOpen }: { p: Pair; row: RetoRow | undefined; me: string | null; onOpen: (r: RetoRow) => void }) {
  const mine = me === p.a || me === p.b;
  return (
    <div className="li" style={{ borderBottom: "1.5px dashed var(--dash)", padding: "8px 0", gap: 10 }}>
      <div className="duo s" aria-hidden="true">
        <MemberChip id={p.a} size="xs" />
        <MemberChip id={p.b} size="xs" />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 14 }}>
          {nameOf(p.a)} y {nameOf(p.b)} {mine && <span className="pill" style={{ height: 20, fontSize: 11, padding: "0 6px" }}>Vos</span>}
        </div>
        <div className="mut" style={{ fontSize: 13 }}>{p.reto.text}</div>
      </div>
      {row ? (
        <button className="thumb-btn" onClick={() => onOpen(row)} aria-label="Ver foto">
          <img src={row.thumb} alt="" className="thumb s" />
        </button>
      ) : (
        <span className="pill" style={{ background: "none", borderStyle: "dashed" }}>Pendiente</span>
      )}
    </div>
  );
}

/** Foto a pantalla completa. La grande se baja recién acá (no se guarda en el celular). */
function Viewer({ row, onClose }: { row: RetoRow; onClose: () => void }) {
  const big = useRetoFoto(row.id);
  return (
    <div className="viewer" role="dialog" aria-modal="true" aria-label="Foto del desafío" onClick={onClose}>
      <button className="pill viewer-x" aria-label="Cerrar" onClick={onClose}>
        <X aria-hidden="true" />
      </button>
      <img src={big.data ?? row.thumb} alt="" className={big.data ? "" : "blur"} />
      <div className="viewer-cap">
        <div className="row" style={{ gap: 6 }}>
          <MemberChip id={row.member} size="xs" />
          <MemberChip id={row.partner} size="xs" />
          <b>
            {nameOf(row.member)} y {nameOf(row.partner)}
          </b>
        </div>
        <div style={{ fontSize: 14, opacity: 0.85 }}>{retoOf(row.slug)?.text}</div>
      </div>
    </div>
  );
}
