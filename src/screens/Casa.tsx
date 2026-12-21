import { useEffect, useMemo, useRef, useState } from "react";
import { BedDouble, Camera, Car, Check, ChevronLeft, ChevronRight, CigaretteOff, Flame, Images, Info, KeyRound, Luggage, Moon, Shirt, ShowerHead, Users, Waves, X, type LucideIcon } from "lucide-react";
import { ErrorState, Header, Skeleton } from "../components/ui";
import { useCasa, useCasaFoto, useCasaFotos, useCasaThumbs, usePrecargaCasa } from "../data/hooks";
import type { CasaFoto } from "../data/types";
import { useAtras } from "../lib/atras";

const ICONS: Record<string, LucideIcon> = { moon: Moon, nosmoke: CigaretteOff, users: Users, camera: Camera, car: Car, waves: Waves, luggage: Luggage, key: KeyRound, shower: ShowerHead, flame: Flame, shirt: Shirt };

/** Todo lo de la casa sin entrar a Airbnb: fotos por ambiente, reglas, camas y qué hay. */
export default function Casa({ back }: { back: () => void }) {
  useAtras(back);
  const casa = useCasa();
  const fotos = useCasaFotos();
  const [open, setOpen] = useState<number | null>(null);
  const list = useMemo(() => fotos.data ?? [], [fotos.data]);
  const rooms = useMemo(() => {
    const m = new Map<string, CasaFoto[]>();
    for (const f of list) m.set(f.room, [...(m.get(f.room) ?? []), f]);
    return [...m];
  }, [list]);
  // Portada: la primera foto de cada uno de los primeros ambientes (muelle, pileta, parrilla, jardín, living).
  const tapa = useMemo(() => rooms.slice(0, 5).map(([, f]) => f[0]), [rooms]);
  const c = casa.data;
  const ver = (id: number) => setOpen(list.findIndex((f) => f.id === id));

  return (
    <>
      <Header kicker={c?.barrio ?? "Florianópolis"} title="La casa" back={back} />
      <main className="body stg previa casa">
        {!c && casa.isPending && <Skeleton blocks={[220, 90, 160]} />}
        {!c && casa.isError && <ErrorState retry={() => void casa.refetch()} />}
        {tapa.length > 0 && <Tapa fotos={tapa} total={list.length} ver={ver} />}
        {c && (
          <>
            <section className="card casa-intro">
              <h2 className="hd" style={{ margin: 0, fontSize: 20 }}>{c.titulo}</h2>
              <div className="casa-num">
                {c.numeros.map(([n, l]) => (
                  <div key={l}>
                    <b className="hd">{n}</b>
                    <span>{l}</span>
                  </div>
                ))}
              </div>
              <p>{c.intro}</p>
              <p className="mut">{c.anfitriona}</p>
            </section>
            <Datos titulo="Las reglas" items={c.claves} alerta />
            <Datos titulo="Bueno saberlo" items={c.sirve} />
            <section className="col" style={{ gap: 10 }}>
              <h2 className="hd sec">Dónde se duerme</h2>
              <div className="card casa-camas">
                {c.camas.map(([r, b]) => (
                  <div key={r} className="row" style={{ gap: 10 }}>
                    <BedDouble size={20} aria-hidden="true" style={{ flex: "none" }} />
                    <span><b>{r}</b><br /><span className="mut" style={{ fontSize: 14 }}>{b}</span></span>
                  </div>
                ))}
                <p className="mut casa-full" style={{ margin: 0, fontSize: 13.5 }}>{c.camasNota}</p>
              </div>
            </section>
          </>
        )}
        {rooms.length > 0 && (
          <section className="col" style={{ gap: 14 }}>
            <h2 className="hd sec">Fotos por ambiente</h2>
            {rooms.map(([r, f]) => <Ambiente key={r} nombre={r} fotos={f} ver={ver} />)}
          </section>
        )}
        {c && (
          <section className="col" style={{ gap: 10 }}>
            <h2 className="hd sec">Qué hay</h2>
            <div className="casa-serv">
              {c.servicios.map(([t, xs]) => (
                <div key={t} className="card" style={{ gap: 10 }}>
                  <b>{t}</b>
                  <ul>
                    {xs.map((x) => <li key={x}><Check size={15} strokeWidth={3} aria-hidden="true" />{x}</li>)}
                  </ul>
                </div>
              ))}
              <div className="card" style={{ gap: 10 }}>
                <b>Además</b>
                <ul>
                  {c.no.map((x) => <li key={x}><X size={15} strokeWidth={3} aria-hidden="true" />No hay: {x.toLowerCase()}</li>)}
                  {c.extra.map((x) => <li key={x}><Info size={15} strokeWidth={2.5} aria-hidden="true" />{x}</li>)}
                </ul>
              </div>
            </div>
            <p className="mut" style={{ margin: "0 2px", fontSize: 13 }}>Sacado de la publicación de Airbnb. La dirección y el código de las llaves no van acá.</p>
          </section>
        )}
      </main>
      {open != null && list[open] && <Visor list={list} i={open} go={setOpen} close={() => setOpen(null)} />}
    </>
  );
}

function Datos({ titulo, items, alerta }: { titulo: string; items: { icon: string; title: string; body: string }[]; alerta?: boolean }) {
  return (
    <section className="col" style={{ gap: 10 }}>
      <h2 className="hd sec">{titulo}</h2>
      <div className="casa-datos">
        {items.map((x) => {
          const I = ICONS[x.icon] ?? Info;
          return (
            <div key={x.title} className={`card casa-dato ${alerta ? "al" : ""}`}>
              <span className="kic" aria-hidden="true"><I size={20} /></span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 800, lineHeight: 1.25 }}>{x.title}</div>
                <div className="mut" style={{ fontSize: 14, lineHeight: 1.4 }}>{x.body}</div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Tapa({ fotos, total, ver }: { fotos: CasaFoto[]; total: number; ver: (id: number) => void }) {
  const t = useCasaThumbs(fotos.map((f) => f.id), true).data;
  const big = useCasaFoto(fotos[0].id).data;
  return (
    <section className="casa-tapa" aria-label="Fotos de la casa">
      {fotos.map((f, i) => {
        const src = (i === 0 && big) || t?.[f.id];
        return (
          <button key={f.id} type="button" onClick={() => ver(f.id)} aria-label={`Ver foto: ${f.room}`}>
            {src && <img src={src} alt="" />}
          </button>
        );
      })}
      <button type="button" className="pill casa-todas" onClick={() => ver(fotos[0].id)}>
        <Images aria-hidden="true" />
        {total} fotos
      </button>
    </section>
  );
}

function Ambiente({ nombre, fotos, ver }: { nombre: string; fotos: CasaFoto[]; ver: (id: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [cerca, setCerca] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || cerca) return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && setCerca(true), { rootMargin: "500px" });
    io.observe(el);
    return () => io.disconnect();
  }, [cerca]);
  const t = useCasaThumbs(fotos.map((f) => f.id), cerca).data;
  return (
    <div className="col" style={{ gap: 8 }} ref={ref}>
      <span className="label">{nombre} · {fotos.length}</span>
      <div className="casa-fila">
        {fotos.map((f, i) => (
          <button key={f.id} type="button" style={{ aspectRatio: `${f.w}/${f.h}` }} onClick={() => ver(f.id)} aria-label={`${nombre}, foto ${i + 1}`}>
            {t?.[f.id] && <img src={t[f.id]} alt="" />}
          </button>
        ))}
      </div>
    </div>
  );
}

function Visor({ list, i, go, close }: { list: CasaFoto[]; i: number; go: (i: number) => void; close: () => void }) {
  useAtras(close);
  const f = list[i];
  const mover = (d: number) => {
    const j = i + d;
    if (j >= 0 && j < list.length) go(j);
  };
  const big = useCasaFoto(f.id);
  const mini = useCasaThumbs(list.filter((x) => x.room === f.room).map((x) => x.id), true).data?.[f.id];
  usePrecargaCasa([list[i + 1]?.id, list[i - 1]?.id]);
  const x0 = useRef<number | null>(null);
  const cerrar = useRef<HTMLButtonElement>(null);
  useEffect(() => cerrar.current?.focus(), []);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") mover(1);
      if (e.key === "ArrowLeft") mover(-1);
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });
  const src = big.data ?? mini;
  return (
    <div
      className="viewer casa-visor"
      role="dialog"
      aria-modal="true"
      aria-label={`${f.room}, foto ${i + 1} de ${list.length}`}
      onPointerDown={(e) => (x0.current = e.clientX)}
      onPointerCancel={() => (x0.current = null)}
      onPointerUp={(e) => {
        const dx = x0.current == null ? 0 : e.clientX - x0.current;
        x0.current = null;
        if (Math.abs(dx) > 40) mover(dx < 0 ? 1 : -1);
      }}
    >
      <button ref={cerrar} className="pill viewer-x" aria-label="Cerrar" onClick={close}><X aria-hidden="true" /></button>
      {src && <img key={f.id} src={src} alt={f.room} draggable={false} className={big.data ? "" : "blur"} style={{ aspectRatio: `${f.w}/${f.h}` }} />}
      <div className="row casa-nav">
        <button className="pill" onClick={() => mover(-1)} disabled={i === 0} aria-label="Anterior"><ChevronLeft aria-hidden="true" /></button>
        <div className="viewer-cap" style={{ gap: 0 }}><b>{f.room}</b><span style={{ fontSize: 13, opacity: 0.8 }}>{i + 1} de {list.length}</span></div>
        <button className="pill" onClick={() => mover(1)} disabled={i === list.length - 1} aria-label="Siguiente"><ChevronRight aria-hidden="true" /></button>
      </div>
    </div>
  );
}
