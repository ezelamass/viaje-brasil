import { useEffect, useState } from "react";
import { Check, ChevronDown, ChevronRight, Dices, Lock, Minus, Plus, Star, Trophy, WifiOff } from "lucide-react";
import { ErrorState, Header, OfflineBadge, Sheet, Skeleton, TeamChip, uid } from "../components/ui";
import { errorText, useAddPoints, useCastVote, useDeletePoints, useMeals, usePoints, useTrip, useVoteResults, useVoteStatus } from "../data/hooks";
import { JUEGOS, SIN_REGLAS } from "../data/juegos";
import { TEAMS, membersOf, team, teamOf } from "../data/roster";
import type { Meal, TeamId } from "../data/types";
import { long, short, todayISO } from "../lib/days";
import { jurors, revealed, teamTotals, votable, votersOf } from "../lib/derive";
import { useApp } from "../state";

type Open = { t: "points" } | { t: "vote"; meal?: string } | null;

const revealLabel = (iso: string | null | undefined) => {
  if (!iso) return null;
  const f = new Intl.DateTimeFormat("es-AR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(iso));
  const g = (t: string) => f.find((p) => p.type === t)?.value ?? "";
  return `${g("weekday").replace(".", "")} ${g("day")}, ${g("hour")}:${g("minute")}`;
};

export default function Equipos() {
  const { me, intent, clearIntent, online } = useApp();
  const [view, setView] = useState<"main" | "juegos">("main");
  const [open, setOpen] = useState<Open>(null);
  const points = usePoints();
  const trip = useTrip();
  const meals = useMeals();
  const status = useVoteStatus();
  const isRevealed = revealed(trip.data);
  const results = useVoteResults();
  const today = todayISO();

  useEffect(() => {
    if (intent?.startsWith("vote:")) setOpen({ t: "vote", meal: intent.slice(5) });
    if (intent) clearIntent();
  }, [intent, clearIntent]);

  // Al llegar la hora del revelado, pedir el ranking enseguida.
  useEffect(() => {
    if (isRevealed) results.refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRevealed]);

  if (view === "juegos") return <Juegos back={() => setView("main")} onVote={() => { setView("main"); setOpen({ t: "vote" }); }} />;

  const totals = teamTotals(points.data ?? []);
  const myTeam = me ? teamOf(me) : undefined;
  const list = votable(meals.data ?? [], today);
  const ranking = results.data ?? [];

  return (
    <>
      <Header kicker={isRevealed ? `Revelado · ${revealLabel(trip.data?.votes_reveal_at)}` : long(today)} title="Equipos" />
      <main className="body stg">
        {!online && <OfflineBadge at={points.dataUpdatedAt} />}
        {!points.data && points.isPending ? (
          <Skeleton blocks={[150, 48, 160]} />
        ) : !points.data && points.isError ? (
          <ErrorState retry={() => points.refetch()} />
        ) : (
          <>
            {isRevealed && ranking.length > 0 && <Ranking ranking={ranking} />}
            <div className="row" style={{ gap: 8, alignItems: "stretch" }}>
              {TEAMS.map((t) => (
                <div key={t.id} className="card" style={{ flex: 1, alignItems: "center", gap: 6, padding: "12px 6px", minWidth: 0 }}>
                  <span className={`chip ${t.cls}`} style={{ width: "100%", height: 32, borderRadius: 10, fontSize: 13 }}>{t.name}</span>
                  <div className="big" style={{ fontSize: 34 }} aria-label={`${totals[t.id]} puntos`}>{totals[t.id]}</div>
                  <div className="mut" style={{ fontSize: 11.5, textAlign: "center", lineHeight: 1.45 }}>
                    {membersOf(t.id).map((m) => m.name).join(" · ")}
                  </div>
                </div>
              ))}
            </div>
            <div className="row" style={{ gap: 8 }}>
              <button className="btn btn-dark" style={{ flex: 1, height: 48, fontSize: 15 }} onClick={() => setOpen({ t: "points" })}>
                <Plus aria-hidden="true" />
                Puntos
              </button>
              <button className="btn" style={{ flex: 1, height: 48, fontSize: 15 }} onClick={() => setOpen({ t: "vote" })} disabled={isRevealed}>
                <Star aria-hidden="true" />
                Votar
              </button>
            </div>
            {!isRevealed && (
              <section className="card" style={{ gap: 0, padding: "6px 14px" }} aria-label="Mejor plato">
                <div className="row between" style={{ minHeight: 40 }}>
                  <span className="hd" style={{ fontSize: 17 }}>Mejor plato</span>
                  <span className="row mut" style={{ fontSize: 12, gap: 4 }}>
                    <Lock size={14} aria-hidden="true" />
                    {revealLabel(trip.data?.votes_reveal_at) ?? "Sin fecha"}
                  </span>
                </div>
                {!list.length && <div className="mut" style={{ padding: "8px 0 12px", fontSize: 14 }}>Todavía no hay platos para votar.</div>}
                {list.slice(0, 6).map((m) => {
                  const own = m.team_id === myTeam;
                  const voted = (status.data ?? []).some((s) => s.meal_id === m.id && s.voter === me);
                  return (
                    <button key={m.id} className="li" disabled={own} onClick={() => setOpen({ t: "vote", meal: m.id })} style={{ width: "100%", background: "none", border: 0, borderBottom: "1.5px dashed #C9BCA6", font: "inherit", color: "inherit", textAlign: "left", cursor: own ? "default" : "pointer", padding: "6px 0" }}>
                      <TeamChip id={m.team_id!} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 700 }}>{m.dish || "Sin plato"}</div>
                        <div className="mut" style={{ fontSize: 13 }}>
                          {m.slot === "cena" ? "Cena" : "Almuerzo"} {short(m.day)} · {votersOf(status.data ?? [], m.id)}/{jurors(m.team_id!)}
                        </div>
                      </div>
                      {own ? (
                        <span className="mut" style={{ fontSize: 12 }}>Tu equipo</span>
                      ) : voted ? (
                        <span style={{ color: "var(--acc)", display: "flex" }} role="img" aria-label="Ya votaste">
                          <Check size={22} strokeWidth={2.5} aria-hidden="true" />
                        </span>
                      ) : (
                        <span className="pill" style={{ background: "var(--accs)" }}>Votar</span>
                      )}
                    </button>
                  );
                })}
              </section>
            )}
            <button className="card" style={{ flexDirection: "row", alignItems: "center" }} onClick={() => setView("juegos")}>
              <div className="ic">
                <Dices aria-hidden="true" />
              </div>
              <span style={{ flex: 1, fontWeight: 700 }}>Juegos</span>
              <span className="pill">{JUEGOS.length + SIN_REGLAS.length}</span>
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </>
        )}
      </main>
      {open?.t === "points" && <PointsSheet totals={totals} onClose={() => setOpen(null)} />}
      {open?.t === "vote" && <VoteSheet mealId={open.meal} meals={list} onClose={() => setOpen(null)} />}
    </>
  );
}

function Ranking({ ranking }: { ranking: { team_id: TeamId; average: number; votes: number }[] }) {
  const fmt = (n: number) => n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const win = ranking[0];
  return (
    <section className="card" style={{ gap: 14, padding: "18px 16px" }} aria-label="Ranking del mejor plato">
      <div className="row between">
        <span className="hd" style={{ fontSize: 20 }}>Mejor plato</span>
        <Trophy size={30} className="sway" style={{ color: "var(--acc)" }} aria-label="Trofeo" />
      </div>
      <div style={{ textAlign: "center", padding: "4px 0 6px" }}>
        <span className={`chip pop ${team(win.team_id)?.cls}`} style={{ height: 40, padding: "0 18px", fontSize: 16, animationDelay: ".4s" }}>{team(win.team_id)?.name}</span>
        <div className="big" style={{ marginTop: 8 }}>{fmt(win.average)}</div>
        <div className="mut" style={{ fontSize: 13 }}>promedio sobre 5</div>
      </div>
      {ranking.map((r, i) => (
        <div key={r.team_id} className="col" style={{ gap: 6 }}>
          <div className="row">
            <span className="hd" style={{ fontSize: 20, width: 22 }}>{i + 1}</span>
            <TeamChip id={r.team_id} />
            <span style={{ flex: 1, fontWeight: 700 }}>{team(r.team_id)?.name}</span>
            <span className="hd" style={{ fontSize: 20 }}>{fmt(r.average)}</span>
          </div>
          <div className="row" style={{ gap: 10, paddingLeft: 32 }}>
            <div className="bar" style={{ flex: 1 }}>
              <i style={{ width: `${(r.average / 5) * 100}%`, animationDelay: `${0.3 + i * 0.15}s` }} />
            </div>
            <span className="mut" style={{ fontSize: 12, width: 56, textAlign: "right" }}>{r.votes} votos</span>
          </div>
        </div>
      ))}
    </section>
  );
}

function PointsSheet({ totals, onClose }: { totals: Record<TeamId, number>; onClose: () => void }) {
  const { me, showToast } = useApp();
  const add = useAddPoints();
  const undo = useDeletePoints();
  const [t, setT] = useState<TeamId>("azul");
  const [n, setN] = useState(10);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [id] = useState(uid);
  const clamp = (v: number) => Math.max(-100, Math.min(100, v));
  const submit = async () => {
    setErr(null);
    if (!n) return setErr("Elegí una cantidad.");
    if (!reason.trim()) return setErr("¿Por qué?");
    try {
      await add.mutateAsync({ id, team_id: t, amount: n, reason: reason.trim().slice(0, 80), created_by: me! });
      onClose();
      showToast(`${n > 0 ? "+" : ""}${n} a ${team(t)?.name}`, () => undo.mutate({ id }));
    } catch (e) {
      setErr(errorText(e));
    }
  };
  return (
    <Sheet as="form" label="Sumar puntos" onClose={onClose} onSubmit={submit}>
      <div className="hd" style={{ fontSize: 21 }}>Puntos</div>
      {err && (
        <div className="err" role="alert">
          <WifiOff aria-hidden="true" />
          {err}
        </div>
      )}
      <div className="row" style={{ gap: 8 }} role="radiogroup" aria-label="Equipo">
        {TEAMS.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={t === x.id} className={`chip ${x.cls}`} onClick={() => setT(x.id)} style={{ flex: 1, height: 76, borderRadius: 20, flexDirection: "column", gap: 2, ...(t === x.id ? { outline: "3px solid var(--ink)", outlineOffset: 2 } : { opacity: 0.55 }) }}>
            <span className="hd" style={{ fontSize: 16 }}>{x.name}</span>
            <span style={{ fontSize: 11, fontWeight: 600 }}>{totals[x.id]} pts</span>
          </button>
        ))}
      </div>
      <div className="row" style={{ gap: 10, justifyContent: "center" }}>
        <button type="button" className="btn btn-gh" style={{ width: 52, height: 52, padding: 0, borderRadius: 26 }} aria-label="Restar 1" onClick={() => setN((v) => clamp(v - 1))}>
          <Minus aria-hidden="true" />
        </button>
        <span className="big" style={{ minWidth: 120, textAlign: "center" }} aria-live="polite">{n > 0 ? `+${n}` : n}</span>
        <button type="button" className="btn btn-gh" style={{ width: 52, height: 52, padding: 0, borderRadius: 26 }} aria-label="Sumar 1" onClick={() => setN((v) => clamp(v + 1))}>
          <Plus aria-hidden="true" />
        </button>
      </div>
      <div className="row" style={{ gap: 6 }}>
        {[-5, 5, 10, 20].map((v) => (
          <button key={v} type="button" className="pill" aria-pressed={n === v} style={{ height: 40, flex: 1, justifyContent: "center" }} onClick={() => setN(v)}>
            {v > 0 ? `+${v}` : `−${-v}`}
          </button>
        ))}
      </div>
      <input className="field" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Motivo" aria-label="Motivo" maxLength={80} />
      <button className="btn" type="submit" disabled={add.isPending}>
        {n >= 0 ? "Sumar a" : "Restar a"} {team(t)?.name}
      </button>
    </Sheet>
  );
}

const CRIT = [
  { k: "taste", label: "Sabor" },
  { k: "presentation", label: "Presentación / onda" },
  { k: "cleanliness", label: "Limpieza" },
] as const;

function VoteSheet({ mealId, meals, onClose }: { mealId?: string; meals: Meal[]; onClose: () => void }) {
  const { me, showToast } = useApp();
  const trip = useTrip();
  const status = useVoteStatus();
  const cast = useCastVote();
  const myTeam = me ? teamOf(me) : undefined;
  const options = meals.filter((m) => m.team_id !== myTeam);
  const [sel, setSel] = useState<string | null>(mealId ?? (options.find((m) => !(status.data ?? []).some((s) => s.meal_id === m.id && s.voter === me))?.id ?? options[0]?.id ?? null));
  const [score, setScore] = useState({ taste: 0, presentation: 0, cleanliness: 0 });
  const [err, setErr] = useState<string | null>(null);
  const [pick, setPick] = useState(false);
  const meal = options.find((m) => m.id === sel);
  const done = score.taste && score.presentation && score.cleanliness;

  const submit = async () => {
    if (!meal || !done) return;
    setErr(null);
    try {
      await cast.mutateAsync({ meal: meal.id, voter: me!, ...score });
      onClose();
      showToast("Voto guardado. Es secreto.");
    } catch (e) {
      setErr(errorText(e));
    }
  };

  if (!meal)
    return (
      <Sheet label="Votar plato" onClose={onClose}>
        <div className="hd" style={{ fontSize: 21 }}>Votar plato</div>
        <div className="mut" style={{ padding: "6px 0 12px" }}>Todavía no hay platos de otros equipos para votar.</div>
      </Sheet>
    );

  return (
    <Sheet as="form" label="Votar plato" onClose={onClose} onSubmit={submit}>
      <button type="button" className="row" onClick={() => setPick(!pick)} aria-expanded={pick} style={{ background: "none", border: 0, padding: 0, font: "inherit", color: "inherit", textAlign: "left", cursor: "pointer" }}>
        <TeamChip id={meal.team_id!} size="" />
        <div style={{ flex: 1 }}>
          <div className="hd" style={{ fontSize: 21 }}>{meal.dish || "Sin plato"}</div>
          <div className="mut" style={{ fontSize: 13 }}>
            {meal.slot === "cena" ? "Cena" : "Almuerzo"} · {short(meal.day)} · votaron {votersOf(status.data ?? [], meal.id)}/{jurors(meal.team_id!)}
          </div>
        </div>
        {options.length > 1 && <ChevronDown size={20} aria-hidden="true" />}
      </button>
      {pick && (
        <div className="col" style={{ gap: 6 }}>
          {options.map((m) => (
            <button key={m.id} type="button" className="pill" aria-pressed={m.id === sel} style={{ height: 40, justifyContent: "flex-start" }} onClick={() => { setSel(m.id); setPick(false); setScore({ taste: 0, presentation: 0, cleanliness: 0 }); }}>
              {team(m.team_id)?.short} · {m.dish || "Sin plato"} · {m.slot} {short(m.day)}
            </button>
          ))}
        </div>
      )}
      {err && (
        <div className="err" role="alert">
          <WifiOff aria-hidden="true" />
          {err}
        </div>
      )}
      {CRIT.map(({ k, label }) => (
        <div className="col" style={{ gap: 6 }} key={k}>
          <span style={{ fontWeight: 700 }} id={`c-${k}`}>{label}</span>
          <div className="rt" role="radiogroup" aria-labelledby={`c-${k}`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={score[k] === n} className={score[k] === n ? "on" : ""} onClick={() => setScore((s) => ({ ...s, [k]: n }))}>
                {n}
              </button>
            ))}
          </div>
        </div>
      ))}
      <div className="row mut" style={{ fontSize: 13, gap: 6 }}>
        <Lock size={14} aria-hidden="true" />
        Secreto hasta {revealLabel(trip.data?.votes_reveal_at) ?? "el último día"}
      </div>
      <button className="btn" type="submit" disabled={!done || cast.isPending}>
        Votar
      </button>
    </Sheet>
  );
}

function Juegos({ back, onVote }: { back: () => void; onVote: () => void }) {
  return (
    <>
      <Header kicker={`${JUEGOS.length + SIN_REGLAS.length} juegos`} title="Juegos" back={back} />
      <main className="body" style={{ gap: 0 }}>
        <div className="card" style={{ padding: "0 14px", gap: 0 }}>
          {JUEGOS.map((j, i) => (
            <details className="acc" key={j.title} open={i === 0}>
              <summary>
                <span>{j.title}</span>
                <ChevronDown aria-hidden="true" />
              </summary>
              <div className="rules">
                {j.body}
                {j.vote && (
                  <button className="btn" style={{ height: 44, fontSize: 14, marginTop: 6 }} onClick={onVote}>
                    <Star aria-hidden="true" />
                    Votar plato
                  </button>
                )}
              </div>
            </details>
          ))}
          {SIN_REGLAS.map((t) => (
            <div key={t} style={{ minHeight: 54, display: "flex", alignItems: "center", fontWeight: 700 }}>{t}</div>
          ))}
        </div>
      </main>
    </>
  );
}
