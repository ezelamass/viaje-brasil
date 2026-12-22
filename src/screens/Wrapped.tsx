import { useAtras } from "../lib/atras";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Camera, ChefHat, Crown, Mountain, Trophy, Wallet, X } from "lucide-react";
import { MemberChip, Num } from "../components/ui";
import { useDays, useExpenses, usePlans, usePoints, usePremios, useRetos, useTrip, useVoteResults, useWins } from "../data/hooks";
import { MEMBER_IDS, nameOf, team } from "../data/roster";
import { brl } from "../lib/money";
import { reduced } from "../lib/motion";
import { wrapped } from "../lib/wrapped";
import { useApp } from "../state";

type Slide = { key: string; tone: string; body: ReactNode };
const DUR = 6500;

const names = (ids: string[]) => (ids.length <= 1 ? ids.map(nameOf).join("") : `${ids.slice(0, -1).map(nameOf).join(", ")} y ${nameOf(ids[ids.length - 1])}`);

/** El resumen del viaje en historias: tocá a la derecha para avanzar, a la izquierda para volver. */
export default function Wrapped({ onClose }: { onClose: () => void }) {
  useAtras(onClose);
  const { me } = useApp();
  const trip = useTrip().data;
  const days = useDays().data ?? [];
  const expenses = useExpenses().data ?? [];
  const plans = usePlans().data ?? [];
  const wins = useWins().data ?? [];
  const retos = useRetos().data ?? [];
  const points = usePoints().data ?? [];
  const votes = useVoteResults().data ?? [];
  const premios = usePremios().data ?? [];

  const w = useMemo(
    () => wrapped({ me, members: MEMBER_IDS, days: days.length, expenses, plans, wins, retos, points, votes, premios }),
    [me, days.length, expenses, plans, wins, retos, points, votes, premios],
  );

  const slides: Slide[] = [
    {
      key: "intro",
      tone: "acc",
      body: (
        <>
          <div className="wr-k">Floripa 2027</div>
          <div className="wr-h">Tu viaje en números</div>
          <div className="wr-big">
            <Num value={w.days} />
          </div>
          <div className="wr-p">días · 12 amigos · 3 equipos · 1 casa</div>
        </>
      ),
    },
  ];

  if (w.spent.count)
    slides.push({
      key: "plata",
      tone: "verde",
      body: (
        <>
          <Wallet className="wr-ic" aria-hidden="true" />
          <div className="wr-k">Entre todos gastaron</div>
          <div className="wr-big sm">
            <Num value={w.spent.total} format={(n) => brl(Math.round(n))} ms={1200} />
          </div>
          <div className="wr-p">en {w.spent.count} gastos. Tu parte: {brl(w.spent.mine)}.</div>
          {w.spent.biggest && (
            <div className="wr-p">
              El más grande: <b>{w.spent.biggest.title}</b> ({brl(w.spent.biggest.cents)}).
            </div>
          )}
          {w.spent.banker && (
            <div className="wr-who">
              <MemberChip id={w.spent.banker.member} />
              <span>
                <b>{nameOf(w.spent.banker.member)}</b> fue el banco del viaje: pagó {brl(w.spent.banker.cents)}.
              </span>
            </div>
          )}
        </>
      ),
    });

  if (w.plans.total)
    slides.push({
      key: "planes",
      tone: "azul",
      body: (
        <>
          <Mountain className="wr-ic" aria-hidden="true" />
          <div className="wr-k">El plan tuvo</div>
          <div className="wr-big">
            <Num value={w.plans.total} />
          </div>
          <div className="wr-p">planes</div>
          <div className="wr-row">
            {w.plans.playa > 0 && <span>{w.plans.playa} de playa</span>}
            {w.plans.trilha > 0 && <span>{w.plans.trilha} trilhas</span>}
            {w.plans.barco > 0 && <span>{w.plans.barco} en barco</span>}
          </div>
        </>
      ),
    });

  if (w.chef)
    slides.push({
      key: "chef",
      tone: "amar",
      body: (
        <>
          <ChefHat className="wr-ic" aria-hidden="true" />
          <div className="wr-k">Mejor cocina</div>
          <div className="wr-h">Equipo {team(w.chef.team_id)?.name}</div>
          <div className="wr-big sm">{w.chef.average.toFixed(1).replace(".", ",")}</div>
          <div className="wr-p">de promedio en {w.chef.votes} votos</div>
        </>
      ),
    });

  if (w.retos.done)
    slides.push({
      key: "retos",
      tone: "ink",
      body: (
        <>
          <Camera className="wr-ic" aria-hidden="true" />
          <div className="wr-k">Desafíos cumplidos</div>
          <div className="wr-big">
            <Num value={w.retos.done} />
          </div>
          <div className="wr-p">Vos cumpliste {w.retos.mine}.{w.retos.bestDuo && ` La dupla imbatible: ${nameOf(w.retos.bestDuo.a)} y ${nameOf(w.retos.bestDuo.b)}.`}</div>
          <div className="wr-gal">
            {w.retos.thumbs.map((t, i) => (
              <img key={i} src={t} alt="" style={{ animationDelay: `${300 + i * 80}ms` }} />
            ))}
          </div>
        </>
      ),
    });

  if (w.games.played)
    slides.push({
      key: "juegos",
      tone: "acc",
      body: (
        <>
          <Trophy className="wr-ic" aria-hidden="true" />
          <div className="wr-k">{w.games.champions.length > 1 ? "Campeones del viaje" : "Campeón del viaje"}</div>
          <div className="wr-who big">
            {w.games.champions.map((m) => (
              <MemberChip key={m} id={m} />
            ))}
          </div>
          <div className="wr-h">{names(w.games.champions)}</div>
          <div className="wr-p">
            {w.games.top} puntos{trip?.prize ? `. Se lleva: ${trip.prize}` : ""}.
          </div>
          {w.games.me && w.games.me.points > 0 && !w.games.champions.includes(me ?? "") && (
            <div className="wr-p">
              Vos: puesto {w.games.me.rank}, con {w.games.me.points} puntos.
            </div>
          )}
          {w.games.favorite && <div className="wr-p">Lo más jugado: {w.games.favorite}.</div>}
        </>
      ),
    });

  if (w.teams.winner)
    slides.push({
      key: "equipos",
      tone: w.teams.winner === "amarillo" ? "amar" : w.teams.winner,
      body: (
        <>
          <Crown className="wr-ic" aria-hidden="true" />
          <div className="wr-k">Ganó el equipo</div>
          <div className="wr-h" style={{ fontSize: 44 }}>{team(w.teams.winner)?.name}</div>
          <div className="wr-row">
            {(["azul", "verde", "amarillo"] as const).map((t) => (
              <span key={t}>
                {team(t)?.name}: {w.teams.totals[t]}
              </span>
            ))}
          </div>
        </>
      ),
    });

  slides.push({
    key: "fin",
    tone: "acc",
    body: (
      <>
        <div className="wr-k">Obrigado, Floripa</div>
        <div className="wr-h">¿Adónde vamos el año que viene?</div>
        <div className="wr-who">
          {MEMBER_IDS.map((m) => (
            <MemberChip key={m} id={m} size="s" />
          ))}
        </div>
        <div className="wr-p">Sacale captura y mandala al grupo.</div>
      </>
    ),
  });

  const [i, setI] = useState(0);
  const last = slides.length - 1;
  const cur = Math.min(i, last);
  // Avanza sola; con movimiento reducido, solo con el dedo.
  useEffect(() => {
    if (reduced() || cur === last) return;
    const t = window.setTimeout(() => setI(cur + 1), DUR);
    return () => window.clearTimeout(t);
  }, [cur, last]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setI((x) => Math.min(x + 1, last));
      if (e.key === "ArrowLeft") setI((x) => Math.max(x - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [last, onClose]);

  const s = slides[cur];
  return (
    <div className={`wr t-${s.tone}`} role="dialog" aria-modal="true" aria-label="Tu viaje en números">
      <div className="wr-bars" aria-hidden="true">
        {slides.map((x, j) => (
          <span key={x.key}>
            <i className={j < cur ? "full" : j === cur ? "run" : ""} style={j === cur ? { animationDuration: `${DUR}ms` } : undefined} key={j === cur ? `run-${cur}` : x.key} />
          </span>
        ))}
      </div>
      <button className="wr-x" aria-label="Cerrar" onClick={onClose}>
        <X aria-hidden="true" />
      </button>
      <div className="wr-slide" key={s.key} aria-live="polite">
        {s.body}
      </div>
      <button className="wr-nav prev" aria-label="Anterior" onClick={() => setI(Math.max(cur - 1, 0))} />
      <button className="wr-nav next" aria-label={cur === last ? "Cerrar" : "Siguiente"} onClick={() => (cur === last ? onClose() : setI(cur + 1))} />
    </div>
  );
}
