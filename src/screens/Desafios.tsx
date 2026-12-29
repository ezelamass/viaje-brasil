import { useEffect, useMemo, useRef, useState } from "react";
import { anotarFalla } from "../lib/fallas";
import CamaraDoble, { hayCamara } from "../components/CamaraDoble";
import { ArrowUpFromLine, Camera, Check, ChevronRight, Lock, LockOpen, Plus, X } from "lucide-react";
import { Face, Header, MemberChip, Sheet, uid } from "../components/ui";
import { errorText, useCompleteReto, useDays, useRetoFoto, useRetos, useUndoReto } from "../data/hooks";
import { MEMBER_IDS, nameOf, teamOf } from "../data/roster";
import { useAtras } from "../lib/atras";
import { long, short, todayISO } from "../lib/days";
import { compress } from "../lib/photo";
import { celebrate } from "../lib/confetti";
import { doneBy, pairOf, RETO_POINTS, RETOS, retoOf, schedule, type Pair, type Reto, type RetoRow } from "../lib/retos";
import { abrir, frenado, pasos, useAbierto } from "../lib/desbloqueo";
import { haptic, reduced } from "../lib/motion";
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
  const seen = useAbierto(today, me);
  if (!me || !mine) return null;
  const done = doneBy(retos, today, me, mine.partner);
  const open = seen || !!done;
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
      {/* La clave reinicia la ruleta al cambiar de día o de persona. */}
      <Misterio key={`${today}|${me}`} partner={mine.partner} reto={mine.reto} me={me} open={open} onOpen={() => abrir(today, me)} />
      {open && (
        <div className="reto-abre col" style={{ gap: 12 }}>
          <div className="hd" style={{ fontSize: 18, lineHeight: 1.25, textAlign: "center" }}>
            Foto con {nameOf(mine.partner)} y {mine.reto.text}
          </div>
          {done ? <Done row={done} me={me} /> : <Upload me={me} partner={mine.partner} day={today} slug={mine.reto.slug} />}
        </div>
      )}
    </section>
  );
}

type Fase = "cerrado" | "tiembla" | "cara" | "cosa";
const PASOS = 14;

/**
 * Los dos casilleros del día: con quién y con qué. Tapados, tiemblan al tocar «Desbloquear» y
 * giran como una ruleta que frena: primero sale la persona, después el objeto, y confetti.
 */
function Misterio({ partner, reto, me, open, onOpen }: { partner: string; reto: Reto; me: string; open: boolean; onOpen: () => void }) {
  const [fase, setFase] = useState<Fase>("cerrado");
  const [cara, setCara] = useState<string | null>(null);
  const [cosa, setCosa] = useState<Reto | null>(null);
  const [tick, setTick] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const vivo = useRef(true);
  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false; // se fue de la pantalla: la ruleta se corta y queda tapado
    };
  }, []);

  const girar = async <T,>(xs: T[], set: (x: T) => void) => {
    for (let i = 0; i < xs.length; i++) {
      if (!vivo.current) return;
      set(xs[i]);
      setTick((t) => t + 1);
      haptic(i === xs.length - 1 ? [18, 30, 24] : 5);
      await new Promise((r) => setTimeout(r, i === xs.length - 1 ? 420 : frenado(i, xs.length)));
    }
  };

  const desbloquear = async () => {
    if (fase !== "cerrado") return;
    if (reduced()) return onOpen();
    haptic([10, 40, 10, 40, 10]);
    setFase("tiembla");
    await new Promise((r) => setTimeout(r, 520));
    if (!vivo.current) return;
    setFase("cara");
    await girar(pasos(MEMBER_IDS.filter((m) => m !== me), partner, PASOS), setCara);
    if (!vivo.current) return;
    setFase("cosa");
    await girar(pasos(RETOS, reto, PASOS), setCosa);
    if (!vivo.current) return;
    onOpen();
    const r = box.current?.getBoundingClientRect();
    celebrate(r && { x: r.left + r.width / 2, y: r.top + r.height / 2 }, 30);
  };

  const verCara = open ? partner : cara;
  const verCosa = open ? reto : cosa;
  const caraLista = open || fase === "cosa";
  const giraCara = !open && fase === "cara";
  const giraCosa = !open && fase === "cosa";
  const caja = (gira: boolean, lista: boolean) => `mist-caja ${gira ? "gira" : ""} ${lista ? "lista" : ""} ${fase === "tiembla" && !open ? "tiembla" : ""}`;

  return (
    <>
      <div className="mist" ref={box}>
        <div className="mist-col">
          <div className={`${caja(giraCara, caraLista)} eq-${teamOf(partner)}`} aria-hidden="true">
            {verCara ? <span key={giraCara ? tick : "fin"} className="mist-in"><Face id={verCara} /></span> : <span className="mist-q">?</span>}
          </div>
          <span className="mist-n">{caraLista ? nameOf(partner) : "¿Con quién?"}</span>
        </div>
        <Plus className="mist-mas" strokeWidth={3.5} aria-hidden="true" />
        <div className="mist-col">
          <div className={`${caja(giraCosa, open)} dos`} aria-hidden="true">
            {verCosa ? <span key={giraCosa ? tick : "fin"} className="mist-in emo">{verCosa.emoji}</span> : <span className="mist-q">?</span>}
          </div>
          <span className="mist-n">{open ? reto.name : "¿Con qué?"}</span>
        </div>
      </div>
      {!open && (
        <button className={`btn mist-btn ${fase === "cerrado" ? "" : "va"}`} onClick={desbloquear} disabled={fase !== "cerrado"} type="button">
          {fase === "cerrado" ? <Lock aria-hidden="true" /> : <LockOpen aria-hidden="true" />}
          {fase === "cerrado" ? "Desbloquear" : fase === "cosa" ? "¿Y con qué…?" : "¿Con quién te toca…?"}
        </button>
      )}
    </>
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
  // El id se fija con la foto, no con cada toque de «Publicar»: si se guardó y se cortó la respuesta,
  // reintentar reusa la misma fila en vez de chocar.
  const [shot, setShot] = useState<{ photo: string; thumb: string; id: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [camara, setCamara] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const done = useCompleteReto();
  const undo = useUndoReto();
  const { showToast } = useApp();
  // Publicaciones que dieron error: pudieron guardarse igual (se cortó la respuesta) y ya estar como
  // historia. Si la persona cambia de foto o se arrepiente, se dan de baja.
  const fallidos = useRef<{ id: string }[]>([]);
  const abierta = useRef(false);
  const cerrar = () => {
    abierta.current = false;
    // Si todavía está subiendo, sigue: al terminar sale el aviso con «Deshacer», o se da de baja si falla.
    if (!done.isPending) for (const x of fallidos.current.splice(0)) undo.mutate(x);
    setShot(null);
  };

  const pick = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    setErr(null);
    try {
      setShot({ ...(await compress(f)), id: uid() });
      setCamara(false);
    } catch (e) {
      anotarFalla("desafio leer foto", e, `${f.type} ${Math.round(f.size / 1024)}KB`);
      setCamara(false); // si no, el error queda tapado
      setErr("No se pudo leer la foto. Probá con otra.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
      if (cam.current) cam.current.value = "";
    }
  };

  const publish = async () => {
    if (!shot) return;
    abierta.current = true;
    const ids = { id: shot.id };
    setErr(null);
    try {
      for (const x of [...fallidos.current]) if (x.id !== ids.id) {
        await undo.mutateAsync(x);
        fallidos.current = fallidos.current.filter((y) => y !== x);
      }
      await done.mutateAsync({ ...ids, day, member: me, partner, slug, photo: shot.photo, thumb: shot.thumb });
      fallidos.current = [];
      setShot(null);
      celebrate();
      showToast(`Desafío cumplido: +${RETO_POINTS} para vos y ${nameOf(partner)}. Ya está en tu historia`, () => undo.mutate(ids));
    } catch (e) {
      anotarFalla("desafio subir", e, `${Math.round(shot.photo.length / 1024)}KB`);
      if (!fallidos.current.some((x) => x.id === ids.id)) fallidos.current.push(ids);
      if (!abierta.current) for (const x of fallidos.current.splice(0)) undo.mutate(x);
      setErr(errorText(e));
    }
  };

  return (
    <>
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className={`btn ${busy ? "is-busy" : ""}`} style={{ height: 50, flex: 3 }} disabled={busy} onClick={() => (hayCamara() ? setCamara(true) : cam.current?.click())}>
          <Camera aria-hidden="true" />
          {busy ? "Preparando…" : "Sacar foto"}
        </button>
        <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => pick(e.target.files?.[0])} />
        <label className="btn btn-gh" style={{ height: 50, cursor: "pointer", flex: 2, padding: "0 12px" }} aria-label="Subir una foto del celular">
          <ArrowUpFromLine aria-hidden="true" />
          Subir
          <input ref={input} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
        </label>
      </div>
      <div className="mut" style={{ fontSize: 12.5, textAlign: "center", marginTop: -2 }}>Se sube acá mismo y el desafío queda cumplido al publicarla.</div>
      {err && !shot && <div className="err">{err}</div>}
      {camara && (
        <CamaraDoble
          close={() => setCamara(false)}
          onNativa={() => {
            cam.current?.click();
          }}
          onFoto={(f, aviso) => {
            setShot({ ...f, id: uid() });
            setErr(aviso ?? null);
            setCamara(false);
          }}
        />
      )}
      {shot && (
        <Sheet label="Publicar desafío" onClose={cerrar}>
          <img src={shot.photo} alt="Tu foto" className="preview" />
          <p style={{ margin: 0, fontSize: 14 }}>
            Suma <b>+{RETO_POINTS}</b> para vos y para <b>{nameOf(partner)}</b>. También sale como historia tuya y le avisa a todo el grupo.
          </p>
          {err && <div className="err">{err}</div>}
          <div className="row" style={{ gap: 8 }}>
            <button className="btn btn-gh" style={{ flex: 1 }} onClick={() => input.current?.click()} disabled={done.isPending} type="button">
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
  useAtras(back);
  const { me } = useApp();
  const today = todayISO();
  const plan = useSchedule();
  const retos = useRetos();
  const rows = retos.data ?? [];
  const [open, setOpen] = useState<RetoRow | null>(null);
  const pairs = plan.get(today) ?? [];
  const mine = me ? pairOf(pairs, me) : undefined;
  const seen = useAbierto(today, me);
  // Con las otras cinco duplas a la vista, la tuya se saca por descarte: la lista espera.
  const tapado = !!me && !!mine && !seen && !doneBy(rows, today, me, mine.partner);
  // Las fotos de hoy también delatan las duplas.
  const ocultas = tapado && rows.some((r) => r.day === today);
  const byDay = [...new Set(rows.map((r) => r.day))].filter((d) => !tapado || d !== today).sort().reverse();

  return (
    <>
      <Header kicker={long(today)} title="Desafíos" back={back} />
      <main className="body stg">
        <RetoCard />
        <p className="mut" style={{ margin: "0 2px", fontSize: 13.5, lineHeight: 1.45 }}>
          Cada día te toca alguien de otro equipo y algo raro que tiene que salir en la foto. Con los dos y el objeto, está cumplido: <b>+{RETO_POINTS} a cada uno</b> en la tabla individual.
        </p>
        {pairs.length > 0 && (
          <>
            <h2 className="hd sec">Las duplas de hoy</h2>
            {tapado ? (
              <div className="mut" style={{ fontSize: 14, margin: "0 2px" }}>Desbloqueá tu desafío para ver qué les tocó a los demás.</div>
            ) : (
            <div className="card" style={{ padding: "4px 14px", gap: 0 }}>
              {pairs.map((p) => (
                <PairRow key={p.a} p={p} row={doneBy(rows, today, p.a, p.b)} me={me} onOpen={setOpen} />
              ))}
            </div>
            )}
          </>
        )}
        <h2 className="hd sec">Fotos del viaje</h2>
        {ocultas && <div className="mut" style={{ fontSize: 14, margin: "0 2px" }}>Ya hay fotos de hoy. Aparecen cuando desbloquees el tuyo.</div>}
        {!byDay.length && !ocultas && <div className="mut" style={{ fontSize: 14, margin: "0 2px" }}>Todavía no hay fotos. La primera dupla que cumpla aparece acá.</div>}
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
        <div className="mut" style={{ fontSize: 13 }}>{p.reto.emoji} {p.reto.text}</div>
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
  useAtras(onClose);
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
