import { useEffect, useMemo, useRef, useState } from "react";
import { BedDouble, Camera, Car, Check, CigaretteOff, Flame, Images, Info, KeyRound, Luggage, Moon, Shirt, ShowerHead, Users, Waves, X, type LucideIcon } from "lucide-react";
import { ErrorState, Header, Skeleton } from "../components/ui";
import { useCasa, useCasaFoto, useCasaFotos, useCasaThumbs, usePrecargaCasa } from "../data/hooks";
import type { CasaFoto } from "../data/types";
import { Visor } from "../components/Visor";
import { useAtras } from "../lib/atras";

const ICONS: Record<string, LucideIcon> = { moon: Moon, nosmoke: CigaretteOff, users: Users, camera: Camera, car: Car, waves: Waves, luggage: Luggage, key: KeyRound, shower: ShowerHead, flame: Flame, shirt: Shirt };

/** Todo lo de la casa sin entrar a Airbnb: qué hay, fotos por ambiente, reglas y camas. */
export default function Casa({ back }: { back: () => void }) {
  useAtras(back);
  const casa = useCasa();
  const fotos = useCasaFotos();
  const [open, setOpen] = useState<{ list: CasaFoto[]; i: number } | null>(null);
  const list = useMemo(() => fotos.data ?? [], [fotos.data]);
  const rooms = useMemo(() => {
    const m = new Map<string, CasaFoto[]>();
    for (const f of list) m.set(f.room, [...(m.get(f.room) ?? []), f]);
    return [...m];
  }, [list]);
  // Portada: la primera foto de cada uno de los primeros ambientes (muelle, pileta, parrilla, jardín, living).
  const tapa = useMemo(() => rooms.slice(0, 5).map(([, f]) => f[0]), [rooms]);
  const c = casa.data;
  const ver = (id: number) => setOpen({ list, i: list.findIndex((f) => f.id === id) });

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
            </section>
            {!fotos.data && (fotos.isError ? <ErrorState retry={() => void fotos.refetch()} /> : <Skeleton blocks={[160]} />)}
            {rooms.length > 0 && <Ambientes rooms={rooms} ver={(l, i) => setOpen({ list: l, i })} />}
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
            <p className="mut" style={{ margin: "0 2px", fontSize: 13 }}>Sacado de la publicación de Airbnb. La dirección y el código de las llaves no van acá.</p>
          </>
        )}
      </main>
      {open && <VisorCasa {...open} go={(i) => setOpen({ ...open, i })} close={() => setOpen(null)} />}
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

/** Un ambiente a la vez: el filtro elige cuál, y el visor pasa solo por las fotos de ese. */
function Ambientes({ rooms, ver }: { rooms: [string, CasaFoto[]][]; ver: (l: CasaFoto[], i: number) => void }) {
  const [elegido, setElegido] = useState(rooms[0][0]);
  const [nombre, fotos] = rooms.find(([r]) => r === elegido) ?? rooms[0];
  return (
    <section className="col" style={{ gap: 10 }}>
      <h2 className="hd sec">Fotos por ambiente</h2>
      <div className="casa-filtros" role="group" aria-label="Ambiente">
        {rooms.map(([r, f]) => (
          <button key={r} type="button" className="pill" aria-pressed={r === nombre} onClick={(e) => { setElegido(r); e.currentTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" }); }}>
            {r} · {f.length}
          </button>
        ))}
      </div>
      <Ambiente key={nombre} nombre={nombre} fotos={fotos} ver={(i) => ver(fotos, i)} />
    </section>
  );
}

function Ambiente({ nombre, fotos, ver }: { nombre: string; fotos: CasaFoto[]; ver: (i: number) => void }) {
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
    <div className="casa-fila" ref={ref}>
      {fotos.map((f, i) => (
        <button key={f.id} type="button" style={{ aspectRatio: `${f.w}/${f.h}` }} onClick={() => ver(i)} aria-label={`${nombre}, foto ${i + 1}`}>
          {t?.[f.id] && <img src={t[f.id]} alt="" />}
        </button>
      ))}
    </div>
  );
}

function VisorCasa({ list, i, go, close }: { list: CasaFoto[]; i: number; go: (i: number) => void; close: () => void }) {
  const f = list[i];
  const big = useCasaFoto(f.id).data;
  const mini = useCasaThumbs(list.filter((x) => x.room === f.room).map((x) => x.id), true).data?.[f.id];
  usePrecargaCasa([list[i + 1]?.id, list[i - 1]?.id]);
  return <Visor src={big ?? mini} borrosa={!big} ratio={`${f.w}/${f.h}`} label={f.room} i={i} n={list.length} go={go} close={close} />;
}
